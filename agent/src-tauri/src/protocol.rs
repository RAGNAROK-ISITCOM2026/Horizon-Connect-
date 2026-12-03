//! The box protocol: a mirror of the comment block and code in embaded/agents.py, which is the
//! source of truth. Pure functions only (no network, no clock, no randomness) so every value can
//! be checked against tests/vectors.json, which was generated from the box code.
//!
//! Nonces, secrets and keys are hashed as raw bytes; they travel as lowercase hex.

use std::net::Ipv4Addr;

use hmac::{Hmac, KeyInit, Mac};
use serde::{Deserialize, Serialize};
use sha2::Sha256;

/// Same alphabet as the box (no 0/O or 1/I, easy to read off its screen).
const CODE_ALPHABET: &[u8; 32] = b"23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
const CODE_LENGTH: usize = 8;
pub const NONCE_BYTES: usize = 16;
pub const KEY_BYTES: usize = 32;
const ID_BYTES: usize = 4;

type HmacSha256 = Hmac<Sha256>;

/// What a typed pairing code carries.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct PairingCode {
    /// The last two octets of the box's IPv4 address.
    pub host16: u16,
    /// The one-time 24-bit secret shown with them.
    pub secret: u32,
}

impl PairingCode {
    /// The secret as the box hashes it: 3 bytes, big-endian.
    pub fn secret_bytes(&self) -> [u8; 3] {
        let [_, high, middle, low] = self.secret.to_be_bytes();
        [high, middle, low]
    }
}

/// Decodes a typed code like the box's read_code(): spaces and dashes ignored, any case.
pub fn read_code(typed: &str) -> Option<PairingCode> {
    let compact: Vec<u8> = typed
        .bytes()
        .filter(|c| *c != b' ' && *c != b'-')
        .map(|c| c.to_ascii_uppercase())
        .collect();
    if compact.len() != CODE_LENGTH {
        return None;
    }
    let mut value: u64 = 0;
    for c in compact {
        let digit = CODE_ALPHABET.iter().position(|a| *a == c)?;
        value = (value << 5) | digit as u64;
    }
    Some(PairingCode {
        host16: (value >> 24) as u16,
        secret: (value & 0xFF_FFFF) as u32,
    })
}

/// The box's address: the first two octets come from this PC's own LAN address (the code only
/// has room for the last two), so the box must be in the same /16 as the PC.
pub fn box_ip(own_ip: Ipv4Addr, host16: u16) -> Ipv4Addr {
    let [a, b, _, _] = own_ip.octets();
    let [c, d] = host16.to_be_bytes();
    Ipv4Addr::new(a, b, c, d)
}

/// HMAC-SHA256 of the concatenated parts (RFC 2104, the same as the box's hmac_sha256).
pub fn hmac_sha256(key: &[u8], parts: &[&[u8]]) -> [u8; 32] {
    let mut mac = new_mac(key);
    for part in parts {
        mac.update(part);
    }
    let mut out = [0u8; 32];
    out.copy_from_slice(&mac.finalize().into_bytes());
    out
}

/// Checks a tag in a time that doesn't depend on where it differs (like the box's is_same).
fn is_valid_tag(key: &[u8], parts: &[&[u8]], tag: &[u8]) -> bool {
    let mut mac = new_mac(key);
    for part in parts {
        mac.update(part);
    }
    mac.verify_slice(tag).is_ok()
}

fn new_mac(key: &[u8]) -> HmacSha256 {
    // HMAC accepts keys of any length (long ones are hashed first), so this cannot fail; the
    // Result only exists because KeyInit is shared with fixed-key-size algorithms.
    <HmacSha256 as KeyInit>::new_from_slice(key).expect("HMAC accepts keys of any length")
}

/// Decodes exactly N bytes of hex, or None (wrong length or not hex).
fn unhex<const N: usize>(text: &str) -> Option<[u8; N]> {
    let mut out = [0u8; N];
    hex::decode_to_slice(text, &mut out).ok()?;
    Some(out)
}

// ───────── Pairing ─────────

/// How this PC introduces itself to the box.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct PcIdentity {
    /// Shown on the box; the box keeps only what its font can draw, 12 characters at most.
    pub name: String,
    /// "AA:BB:CC:DD:EE:FF" of the LAN card, used by the box for Wake-on-LAN.
    pub mac: String,
    pub os: String,
}

#[derive(Serialize)]
struct PairRequest<'a> {
    proof: String,
    nonce: String,
    name: &'a str,
    mac: &'a str,
    os: &'a str,
}

/// proof = HMAC(secret, "pair\n" + nonce): shows the box we read its code, without sending it.
pub fn pair_proof(secret: &[u8; 3], nonce: &[u8; NONCE_BYTES]) -> [u8; 32] {
    hmac_sha256(secret, &[b"pair\n", nonce])
}

/// The JSON body of POST /pair.
pub fn pair_request_body(code: &PairingCode, nonce: &[u8; NONCE_BYTES], pc: &PcIdentity) -> Vec<u8> {
    let request = PairRequest {
        proof: hex::encode(pair_proof(&code.secret_bytes(), nonce)),
        nonce: hex::encode(nonce),
        name: &pc.name,
        mac: &pc.mac,
        os: &pc.os,
    };
    // Serializing a struct of strings to a Vec cannot fail (no maps with non-string keys, no IO).
    serde_json::to_vec(&request).expect("a struct of strings always serializes")
}

#[derive(Deserialize)]
struct PairReply {
    id: String,
    nonce: String,
    key: String,
    proof: String,
}

/// Why a 200 reply to /pair was refused.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum PairReplyError {
    /// Not the JSON shape the box sends.
    Malformed,
    /// The proof doesn't match: whoever answered doesn't know the code's secret.
    NotFromBox,
}

/// The box's agent id and the unwrapped 32-byte key, from a 200 reply to /pair.
/// Fails closed: the key is only trusted after its proof checks out.
pub fn open_pair_reply(
    code: &PairingCode,
    agent_nonce: &[u8; NONCE_BYTES],
    reply: &[u8],
) -> Result<(String, [u8; KEY_BYTES]), PairReplyError> {
    let parsed: PairReply = serde_json::from_slice(reply).map_err(|_| PairReplyError::Malformed)?;
    let box_nonce = unhex::<NONCE_BYTES>(&parsed.nonce).ok_or(PairReplyError::Malformed)?;
    let sent_key = unhex::<KEY_BYTES>(&parsed.key).ok_or(PairReplyError::Malformed)?;
    let proof = unhex::<32>(&parsed.proof).ok_or(PairReplyError::Malformed)?;
    // The id is sent back in every beat and stored in a file: accept only what the box makes.
    if unhex::<ID_BYTES>(&parsed.id).is_none() {
        return Err(PairReplyError::Malformed);
    }
    let shared = hmac_sha256(&code.secret_bytes(), &[agent_nonce, &box_nonce]);
    if !is_valid_tag(&shared, &[b"box\n", &sent_key], &proof) {
        return Err(PairReplyError::NotFromBox);
    }
    let wrap = hmac_sha256(&shared, &[b"wrap"]);
    let mut key = [0u8; KEY_BYTES];
    for (i, byte) in key.iter_mut().enumerate() {
        *byte = sent_key[i] ^ wrap[i];
    }
    Ok((parsed.id, key))
}

// ───────── Beats ─────────

/// One heartbeat's content. "on" is always true: a PC that is off doesn't beat.
#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
pub struct Beat {
    pub id: String,
    pub seq: u64,
    on: bool,
    pub cpu: Option<u8>,
    pub temp: Option<i32>,
    pub idle_s: Option<u64>,
    pub busy: bool,
    pub closing: bool,
}

/// The readings that go into a beat.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub struct Readings {
    pub cpu: Option<u8>,
    pub temp: Option<i32>,
    pub idle_s: Option<u64>,
    pub busy: bool,
}

impl Beat {
    pub fn new(id: &str, seq: u64, readings: Readings, closing: bool) -> Beat {
        Beat {
            id: id.to_owned(),
            seq,
            on: true,
            cpu: readings.cpu,
            temp: readings.temp,
            idle_s: readings.idle_s,
            busy: readings.busy,
            closing,
        }
    }

    /// The exact body bytes to send (and to sign).
    pub fn to_body(&self) -> Vec<u8> {
        // Strings, integers and booleans only: serializing to a Vec cannot fail.
        serde_json::to_vec(self).expect("a beat always serializes")
    }
}

/// The X-Sig header for a beat body: hex HMAC(key, "beat\n" + body).
pub fn beat_signature(key: &[u8; KEY_BYTES], body: &[u8]) -> String {
    hex::encode(hmac_sha256(key, &[b"beat\n", body]))
}

/// The seq for the next beat: Unix time in ms, so it keeps growing across restarts without being
/// stored; if the clock gives a value that isn't above the last one, the last one plus one.
pub fn next_seq(now_ms: u64, last_seq: u64) -> u64 {
    if now_ms > last_seq {
        now_ms
    } else {
        last_seq.saturating_add(1)
    }
}

/// What the box asked for in a verified reply.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Action {
    Nothing,
    Close,
}

#[derive(Deserialize)]
struct BeatReply {
    seq: u64,
    action: Option<String>,
}

/// Why a 200 reply to /beat was not trusted.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum BeatReplyError {
    /// Missing or wrong X-Sig: anyone on the Wi-Fi could have sent it.
    BadSignature,
    /// Signed, but not the shape the box sends.
    Malformed,
    /// Signed, but for another beat (a replayed reply).
    WrongSeq,
}

/// The action from a 200 reply to /beat. Fails closed: nothing in the reply is used unless the
/// signature is valid and the reply answers the beat we just sent.
pub fn open_beat_reply(
    key: &[u8; KEY_BYTES],
    sent_seq: u64,
    body: &[u8],
    signature: Option<&str>,
) -> Result<Action, BeatReplyError> {
    let tag = signature.and_then(unhex::<32>).ok_or(BeatReplyError::BadSignature)?;
    if !is_valid_tag(key, &[b"reply\n", body], &tag) {
        return Err(BeatReplyError::BadSignature);
    }
    let reply: BeatReply = serde_json::from_slice(body).map_err(|_| BeatReplyError::Malformed)?;
    if reply.seq != sent_seq {
        return Err(BeatReplyError::WrongSeq);
    }
    // An action this agent doesn't know (from a newer box) is ignored rather than guessed at:
    // doing nothing is the safe direction, the PC stays on.
    Ok(match reply.action.as_deref() {
        Some("close") => Action::Close,
        _ => Action::Nothing,
    })
}

#[derive(Deserialize)]
struct ErrorReply {
    error: String,
}

/// The word of an error reply ({"error": word}), if the body is one.
pub fn error_word(body: &[u8]) -> Option<String> {
    serde_json::from_slice::<ErrorReply>(body).ok().map(|reply| reply.error)
}
