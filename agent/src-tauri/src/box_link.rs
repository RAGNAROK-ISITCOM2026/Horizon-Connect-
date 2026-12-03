//! The only module that talks to the box over the network (plain HTTP on the LAN; the
//! signatures in protocol.rs, not the transport, make messages trustworthy).

use std::net::{Ipv4Addr, UdpSocket};
use std::time::Duration;

use reqwest::StatusCode;

use crate::protocol::{self, Action, Beat, PairReplyError, PcIdentity, NONCE_BYTES};
use crate::store::{self, Pairing};

/// Long enough for a box that answers one request per screen frame, short enough that the
/// pairing window doesn't look frozen.
const REQUEST_TIMEOUT: Duration = Duration::from_secs(5);
/// The box refuses requests over 1024 bytes (embaded/http_api.py _MAX_REQUEST_BYTES) and keeps
/// at most 12 characters of the name anyway; this cap keeps a long name from costing the pairing.
const NAME_MAX_CHARS: usize = 64;

/// Pairs with the box whose code the user typed. Err text is shown to the user
/// (e.g. "Wrong code", "Box not found at 192.168.1.23").
pub async fn pair(code: &str, pc_name: &str) -> Result<Pairing, String> {
    let code = protocol::read_code(code).ok_or("That code isn't valid")?;
    let own_ip = own_lan_ipv4().ok_or("This PC isn't on a network: connect it to the box's Wi-Fi")?;
    let box_ip = protocol::box_ip(own_ip, code.host16);
    let pc = PcIdentity {
        name: pc_name.trim().chars().take(NAME_MAX_CHARS).collect(),
        mac: lan_mac(own_ip).ok_or("Couldn't read this PC's network card address")?,
        os: if cfg!(windows) { "windows" } else { "linux" }.to_owned(),
    };
    let mut nonce = [0u8; NONCE_BYTES];
    getrandom::fill(&mut nonce).map_err(|_| "This PC couldn't make a random number; try again")?;

    let request = Outgoing { path: "/pair", body: protocol::pair_request_body(&code, &nonce, &pc), signature: None };
    let (status, reply) = post(&new_client()?, box_ip, request).await?;
    if status != StatusCode::OK {
        return Err(pair_refusal(status, &reply.body, box_ip));
    }
    let (id, key) = protocol::open_pair_reply(&code, &nonce, &reply.body).map_err(|error| match error {
        PairReplyError::NotFromBox | PairReplyError::Malformed => "This reply didn't come from your box".to_owned(),
    })?;
    let pairing = Pairing { box_ip, id, key };
    save_pairing(pairing.clone()).await?;
    Ok(pairing)
}

/// What became of one beat.
#[derive(Clone, Debug, PartialEq)]
pub enum BeatOutcome {
    /// The box took the beat; its signed reply carried this action.
    Accepted(Action),
    /// The box doesn't know this agent id (removed on the box or RESET FACTORY).
    UnknownAgent,
    /// Not delivered, refused for another reason, or a reply we can't trust; text says why.
    Failed(String),
}

/// Sends one signed beat and checks the signed reply.
pub async fn send_beat(client: &reqwest::Client, pairing: &Pairing, beat: &Beat) -> BeatOutcome {
    let body = beat.to_body();
    let signature = Some(protocol::beat_signature(&pairing.key, &body));
    let request = Outgoing { path: "/beat", body, signature };
    let (status, reply) = match post(client, pairing.box_ip, request).await {
        Ok(answer) => answer,
        Err(text) => return BeatOutcome::Failed(text),
    };
    if status == StatusCode::OK {
        // Fails closed: an unsigned or replayed reply is ignored, its action never carried out.
        return match protocol::open_beat_reply(&pairing.key, beat.seq, &reply.body, reply.signature.as_deref()) {
            Ok(action) => BeatOutcome::Accepted(action),
            Err(_) => BeatOutcome::Failed("unsigned reply".to_owned()),
        };
    }
    let word = protocol::error_word(&reply.body);
    if status == StatusCode::UNAUTHORIZED && word.as_deref() == Some("unknown_agent") {
        return BeatOutcome::UnknownAgent;
    }
    BeatOutcome::Failed(format!("the box refused the beat ({})", word.unwrap_or_else(|| status.to_string())))
}

/// One request to the box; `signature` goes in the X-Sig header.
struct Outgoing {
    path: &'static str,
    body: Vec<u8>,
    signature: Option<String>,
}

struct Reply {
    body: Vec<u8>,
    signature: Option<String>,
}

async fn post(client: &reqwest::Client, box_ip: Ipv4Addr, outgoing: Outgoing) -> Result<(StatusCode, Reply), String> {
    let not_found = || format!("Box not found at {box_ip} — same Wi-Fi?");
    let mut request = client
        .post(format!("http://{box_ip}{}", outgoing.path))
        .header("Content-Type", "application/json")
        .body(outgoing.body);
    if let Some(signature) = outgoing.signature {
        request = request.header("X-Sig", signature);
    }
    let response = request.send().await.map_err(|_| not_found())?;
    let status = response.status();
    let signature = response
        .headers()
        .get("X-Sig")
        .and_then(|value| value.to_str().ok())
        .map(str::to_owned);
    let body = response.bytes().await.map_err(|_| not_found())?.to_vec();
    Ok((status, Reply { body, signature }))
}

/// A client for the box. Cheap to build: the box closes every connection, so no pool is kept.
pub fn new_client() -> Result<reqwest::Client, String> {
    reqwest::Client::builder()
        .timeout(REQUEST_TIMEOUT)
        // The box is on the LAN: a proxy from the environment would never reach it.
        .no_proxy()
        .build()
        .map_err(|error| format!("Couldn't start the network client ({error})"))
}

/// The user-facing text for a refused /pair, from the box's error word.
fn pair_refusal(status: StatusCode, body: &[u8], box_ip: Ipv4Addr) -> String {
    match protocol::error_word(body).as_deref() {
        Some("wrong_code") => "Wrong code — check the box screen".to_owned(),
        Some("too_many_tries") => "Too many wrong codes: reopen ADD AGENT on the box".to_owned(),
        Some("not_pairing") => "The box isn't in ADD AGENT mode".to_owned(),
        Some("full") => "The box is full (8 PCs)".to_owned(),
        Some("bad_request") => "The box couldn't read this PC's details: use letters and digits in the name".to_owned(),
        Some("save_failed") => "The box couldn't save this PC: try again".to_owned(),
        Some("not_found") => format!("No Ragnarok box at {box_ip}: check the code"),
        _ => format!("The box at {box_ip} answered with an unexpected error ({status})"),
    }
}

async fn save_pairing(pairing: Pairing) -> Result<(), String> {
    // Keychain calls can block (D-Bus, unlock prompt): keep them off the async runtime.
    let saved = store::off_runtime(move || store::save(&pairing)).await;
    // Fails closed: unless the key is known to be stored, the pairing is reported as failed.
    // The box has already added this PC by now, so the user is told where to clean it up.
    match saved {
        Some(Ok(())) => Ok(()),
        Some(Err(text)) => Err(format!("{text}. The box already lists this PC: remove it there before pairing again")),
        None => Err("Couldn't save the pairing on this PC: try again".to_owned()),
    }
}

/// This PC's address on the LAN: the source address the OS would use to reach a private
/// address. connect() on UDP only picks a route; no packet is sent.
fn own_lan_ipv4() -> Option<Ipv4Addr> {
    let socket = UdpSocket::bind((Ipv4Addr::UNSPECIFIED, 0)).ok()?;
    socket.connect((Ipv4Addr::new(10, 255, 255, 255), 1)).ok()?;
    match socket.local_addr().ok()?.ip() {
        std::net::IpAddr::V4(ip) if !ip.is_unspecified() && !ip.is_loopback() => Some(ip),
        _ => None,
    }
}

/// "AA:BB:CC:DD:EE:FF" of the card that carries `own_ip`, so Wake-on-LAN targets the card on
/// the box's network rather than, say, a VPN or virtual adapter.
fn lan_mac(own_ip: Ipv4Addr) -> Option<String> {
    let from_card = sysinfo::Networks::new_with_refreshed_list().ok().and_then(|networks| {
        networks
            .iter()
            .find(|(_, data)| data.ip_networks().iter().any(|net| net.addr == std::net::IpAddr::V4(own_ip)))
            .map(|(_, data)| data.mac_address().0)
    });
    // Fails open: if no card lists that address, the first card's MAC still lets the PC pair;
    // only Wake-on-LAN may then miss.
    let bytes = from_card
        .filter(|bytes| *bytes != [0; 6])
        .or_else(|| mac_address::get_mac_address().ok().flatten().map(|mac| mac.bytes()))?;
    Some(format_mac(bytes))
}

fn format_mac(bytes: [u8; 6]) -> String {
    bytes.iter().map(|byte| format!("{byte:02X}")).collect::<Vec<_>>().join(":")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn mac_is_upper_case_with_colons() {
        assert_eq!(format_mac([0xaa, 0xbb, 0x0c, 0x01, 0x02, 0xff]), "AA:BB:0C:01:02:FF");
    }

    #[test]
    fn each_box_error_word_has_its_own_text() {
        let ip = Ipv4Addr::new(192, 168, 1, 23);
        let text = |status, body: &[u8]| pair_refusal(status, body, ip);
        assert_eq!(text(StatusCode::FORBIDDEN, b"{\"error\": \"wrong_code\"}"), "Wrong code — check the box screen");
        assert_eq!(text(StatusCode::CONFLICT, b"{\"error\": \"full\"}"), "The box is full (8 PCs)");
        assert_eq!(text(StatusCode::FORBIDDEN, b"{\"error\": \"not_pairing\"}"), "The box isn't in ADD AGENT mode");
        assert!(text(StatusCode::BAD_GATEWAY, b"<html>").contains("192.168.1.23"));
    }
}
