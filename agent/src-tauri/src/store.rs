//! Where the pairing is kept. The 32-byte key goes to the OS keychain (Windows Credential
//! Manager, Secret Service on Linux) and nowhere else; the box address and agent id are not
//! secret and go to a small JSON file in the user's config folder.

use std::fs;
use std::io;
use std::net::Ipv4Addr;
use std::path::PathBuf;

use serde::{Deserialize, Serialize};

use crate::protocol::KEY_BYTES;

const APP_FOLDER: &str = "ragnarok-agent";
const RECORD_FILE: &str = "pairing.json";
const KEYCHAIN_SERVICE: &str = "ragnarok-agent";
const KEYCHAIN_USER: &str = "box-key";

/// What pairing gives: where the box is and the shared key.
#[derive(Clone, Debug, PartialEq)]
pub struct Pairing {
    pub box_ip: std::net::Ipv4Addr,
    pub id: String,
    pub key: [u8; 32],
}

/// The non-secret half of a pairing, as written to the file.
#[derive(Debug, PartialEq, Serialize, Deserialize)]
struct Record {
    box_ip: Ipv4Addr,
    id: String,
}

/// The saved pairing, if any. Fails open: an unreadable store means "not paired".
pub fn load() -> Option<Pairing> {
    // Fails open: a missing or damaged file, or a key the keychain won't give, shows the PC as
    // not paired and the user pairs again; nothing is closed or sent with a wrong key.
    let record = read_record()
        .map_err(|error| eprintln!("store: no pairing loaded - {error}"))
        .ok()??;
    let key = read_key()
        .map_err(|error| eprintln!("store: pairing key not loaded - {error}"))
        .ok()?;
    Some(Pairing { box_ip: record.box_ip, id: record.id, key })
}

/// Saves the pairing (key in the OS keychain). Err text is shown to the user.
pub fn save(pairing: &Pairing) -> Result<(), String> {
    // Fails closed: without a keychain the key is not written anywhere else (a plain file would
    // let any program running as this user, or a copied disk, close and spoof this PC).
    keychain_entry()
        .and_then(|entry| entry.set_secret(&pairing.key))
        .map_err(|error| {
            eprintln!("store: key not saved - {error}");
            "This PC has no usable keychain to keep the pairing key (on Linux: install and \
             unlock GNOME Keyring or KWallet), so the pairing wasn't kept"
                .to_owned()
        })?;
    let record = Record { box_ip: pairing.box_ip, id: pairing.id.clone() };
    write_record(&record).map_err(|error| {
        eprintln!("store: pairing file not saved - {error}");
        format!("Couldn't save the pairing on this PC ({error})")
    })
}

/// Forgets the pairing. Fails closed: Err if the key couldn't be removed.
pub fn forget() -> Result<(), String> {
    // Fails closed: never report the pairing as forgotten while its key is still stored.
    let deleted = keychain_entry().and_then(|entry| entry.delete_credential());
    match deleted {
        Ok(()) | Err(keyring::Error::NoEntry) => {}
        Err(error) => return Err(format!("Couldn't remove the pairing key from the keychain ({error})")),
    }
    let path = record_path().ok_or("Couldn't find this user's config folder")?;
    match fs::remove_file(path) {
        Ok(()) => Ok(()),
        Err(error) if error.kind() == io::ErrorKind::NotFound => Ok(()),
        Err(error) => Err(format!("Couldn't delete the pairing file ({error})")),
    }
}

/// Runs blocking store work (keychain calls can wait on D-Bus or an unlock prompt) on its own
/// thread, so an async caller doesn't stall the runtime. None if the work couldn't run.
pub(crate) async fn off_runtime<T: Send + 'static>(work: impl FnOnce() -> T + Send + 'static) -> Option<T> {
    let (sender, receiver) = tokio::sync::oneshot::channel();
    let spawned = std::thread::Builder::new().name("store".into()).spawn(move || {
        // The only failure is a dropped receiver: the caller stopped waiting, nobody needs it.
        let _ = sender.send(work());
    });
    if let Err(error) = spawned {
        eprintln!("store: no thread for keychain work - {error}");
        return None;
    }
    receiver.await.ok()
}

fn keychain_entry() -> keyring::Result<keyring::Entry> {
    keyring::Entry::new(KEYCHAIN_SERVICE, KEYCHAIN_USER)
}

fn read_key() -> Result<[u8; KEY_BYTES], String> {
    let secret = keychain_entry().and_then(|entry| entry.get_secret()).map_err(|e| e.to_string())?;
    // Length only: never put the key bytes in a message.
    <[u8; KEY_BYTES]>::try_from(secret.as_slice())
        .map_err(|_| format!("stored key has {} bytes, not {KEY_BYTES}", secret.len()))
}

/// The record, Ok(None) if there is no file yet.
fn read_record() -> Result<Option<Record>, String> {
    let path = record_path().ok_or("no config folder")?;
    match fs::read(&path) {
        Ok(bytes) => parse_record(&bytes).map(Some),
        Err(error) if error.kind() == io::ErrorKind::NotFound => Ok(None),
        Err(error) => Err(format!("{}: {error}", path.display())),
    }
}

fn parse_record(bytes: &[u8]) -> Result<Record, String> {
    let record: Record = serde_json::from_slice(bytes).map_err(|e| e.to_string())?;
    if record.id.is_empty() {
        return Err("empty agent id".to_owned());
    }
    Ok(record)
}

fn write_record(record: &Record) -> io::Result<()> {
    let path = record_path().ok_or_else(|| io::Error::other("no config folder"))?;
    if let Some(folder) = path.parent() {
        fs::create_dir_all(folder)?;
    }
    let bytes = serde_json::to_vec_pretty(record).map_err(io::Error::other)?;
    // Write then rename, so a crash mid-write leaves the old file rather than half a new one.
    let temporary = path.with_extension("json.tmp");
    fs::write(&temporary, bytes)?;
    fs::rename(&temporary, &path)
}

/// %APPDATA%\ragnarok-agent on Windows; $XDG_CONFIG_HOME or ~/.config /ragnarok-agent elsewhere.
fn record_path() -> Option<PathBuf> {
    config_folder().map(|folder| folder.join(APP_FOLDER).join(RECORD_FILE))
}

#[cfg(windows)]
fn config_folder() -> Option<PathBuf> {
    non_empty_env("APPDATA").map(PathBuf::from)
}

#[cfg(not(windows))]
fn config_folder() -> Option<PathBuf> {
    non_empty_env("XDG_CONFIG_HOME")
        .map(PathBuf::from)
        .or_else(|| non_empty_env("HOME").map(|home| PathBuf::from(home).join(".config")))
}

fn non_empty_env(name: &str) -> Option<std::ffi::OsString> {
    std::env::var_os(name).filter(|value| !value.is_empty())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_saved_record_reads_back() {
        let record = Record { box_ip: Ipv4Addr::new(192, 168, 31, 193), id: "01020304".into() };
        let bytes = serde_json::to_vec_pretty(&record).unwrap();
        assert_eq!(parse_record(&bytes).unwrap(), record);
    }

    #[test]
    fn a_damaged_record_is_refused() {
        assert!(parse_record(b"{\"box_ip\": \"192.168.1\", \"id\": \"01020304\"}").is_err());
        assert!(parse_record(b"{\"box_ip\": \"192.168.1.2\", \"id\": \"\"}").is_err());
        assert!(parse_record(b"not json").is_err());
    }

    #[test]
    fn the_record_never_holds_the_key() {
        let record = Record { box_ip: Ipv4Addr::new(10, 0, 0, 2), id: "abcd0123".into() };
        let text = String::from_utf8(serde_json::to_vec(&record).unwrap()).unwrap();
        assert!(!text.contains("key"));
    }
}
