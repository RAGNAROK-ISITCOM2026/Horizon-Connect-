//! Reproduces every value of tests/vectors.json, which was generated from the box's own code
//! (embaded/agents.py). If one of these fails, the agent and the box no longer understand each
//! other.

use std::net::Ipv4Addr;

use ragnarok_agent_lib::protocol::{self, Action, BeatReplyError, PairReplyError, PcIdentity, Readings};
use serde::Deserialize;

#[derive(Deserialize)]
struct Vectors {
    box_ip: Ipv4Addr,
    code: String,
    code_host16: u16,
    code_secret: u32,
    own_ip_example: Ipv4Addr,
    agent_nonce_hex: String,
    pair_request_proof_hex: String,
    pair_reply_json: String,
    expected_key_hex: String,
    beat_body: String,
    beat_sig_hex: String,
    reply_body: String,
    reply_sig_hex: String,
}

fn vectors() -> Vectors {
    serde_json::from_str(include_str!("vectors.json")).expect("tests/vectors.json parses")
}

fn bytes<const N: usize>(text: &str) -> [u8; N] {
    let mut out = [0u8; N];
    hex::decode_to_slice(text, &mut out).expect("vector is hex of the right length");
    out
}

fn code(v: &Vectors) -> protocol::PairingCode {
    protocol::read_code(&v.code).expect("vector code decodes")
}

#[test]
fn code_decodes_to_host_and_secret() {
    let v = vectors();
    let decoded = code(&v);
    assert_eq!(decoded.host16, v.code_host16);
    assert_eq!(decoded.secret, v.code_secret);
}

#[test]
fn code_ignores_case_spaces_and_dashes() {
    let v = vectors();
    let typed = format!("{}-{}", v.code[..4].to_lowercase(), &v.code[4..]);
    assert_eq!(protocol::read_code(&typed), Some(code(&v)));
    assert_eq!(protocol::read_code(&format!(" {} {} ", &v.code[..4], &v.code[4..])), Some(code(&v)));
}

#[test]
fn bad_codes_are_refused() {
    for typed in ["", "5Z2URMH", "5Z2URMHHH", "5Z2URMH0", "5Z2URMH1", "5Z2URMHO", "5Z2URMHI", "5Z2URMHé"] {
        assert_eq!(protocol::read_code(typed), None, "{typed:?}");
    }
}

#[test]
fn box_ip_takes_first_two_octets_from_this_pc() {
    let v = vectors();
    assert_eq!(protocol::box_ip(v.own_ip_example, code(&v).host16), v.box_ip);
}

#[test]
fn pair_proof_matches_the_box() {
    let v = vectors();
    let nonce = bytes::<16>(&v.agent_nonce_hex);
    let proof = protocol::pair_proof(&code(&v).secret_bytes(), &nonce);
    assert_eq!(hex::encode(proof), v.pair_request_proof_hex);
}

#[test]
fn pair_request_body_carries_proof_nonce_and_identity() {
    let v = vectors();
    let nonce = bytes::<16>(&v.agent_nonce_hex);
    let pc = PcIdentity { name: "Gaming PC".into(), mac: "AA:BB:CC:DD:EE:FF".into(), os: "linux".into() };
    let body: serde_json::Value = serde_json::from_slice(&protocol::pair_request_body(&code(&v), &nonce, &pc)).unwrap();
    assert_eq!(body["proof"], v.pair_request_proof_hex);
    assert_eq!(body["nonce"], v.agent_nonce_hex);
    assert_eq!(body["name"], "Gaming PC");
    assert_eq!(body["mac"], "AA:BB:CC:DD:EE:FF");
    assert_eq!(body["os"], "linux");
}

#[test]
fn pair_reply_opens_to_the_key() {
    let v = vectors();
    let nonce = bytes::<16>(&v.agent_nonce_hex);
    let (id, key) = protocol::open_pair_reply(&code(&v), &nonce, v.pair_reply_json.as_bytes()).unwrap();
    assert_eq!(id, "01020304");
    assert_eq!(hex::encode(key), v.expected_key_hex);
}

#[test]
fn pair_reply_with_any_proof_byte_altered_is_refused() {
    let v = vectors();
    let nonce = bytes::<16>(&v.agent_nonce_hex);
    let reply: serde_json::Value = serde_json::from_str(&v.pair_reply_json).unwrap();
    let proof = bytes::<32>(reply["proof"].as_str().unwrap());
    for index in 0..proof.len() {
        let mut altered = proof;
        altered[index] ^= 0x01;
        let mut tampered = reply.clone();
        tampered["proof"] = hex::encode(altered).into();
        let result = protocol::open_pair_reply(&code(&v), &nonce, tampered.to_string().as_bytes());
        assert_eq!(result, Err(PairReplyError::NotFromBox), "proof byte {index}");
    }
}

#[test]
fn pair_reply_with_altered_key_or_wrong_code_is_refused() {
    let v = vectors();
    let nonce = bytes::<16>(&v.agent_nonce_hex);
    let mut reply: serde_json::Value = serde_json::from_str(&v.pair_reply_json).unwrap();
    let wrong_code = protocol::PairingCode { secret: v.code_secret ^ 1, ..code(&v) };
    assert_eq!(
        protocol::open_pair_reply(&wrong_code, &nonce, v.pair_reply_json.as_bytes()),
        Err(PairReplyError::NotFromBox)
    );
    let mut key = bytes::<32>(reply["key"].as_str().unwrap());
    key[0] ^= 0x80;
    reply["key"] = hex::encode(key).into();
    assert_eq!(
        protocol::open_pair_reply(&code(&v), &nonce, reply.to_string().as_bytes()),
        Err(PairReplyError::NotFromBox)
    );
}

#[test]
fn malformed_pair_replies_are_refused() {
    let v = vectors();
    let nonce = bytes::<16>(&v.agent_nonce_hex);
    let mut short_id: serde_json::Value = serde_json::from_str(&v.pair_reply_json).unwrap();
    short_id["id"] = "0102".into();
    for reply in ["", "{}", "[]", "{\"error\": \"wrong_code\"}", &short_id.to_string()] {
        let result = protocol::open_pair_reply(&code(&v), &nonce, reply.as_bytes());
        assert_eq!(result, Err(PairReplyError::Malformed), "{reply:?}");
    }
}

#[test]
fn beat_signature_matches_the_box() {
    let v = vectors();
    let key = bytes::<32>(&v.expected_key_hex);
    assert_eq!(protocol::beat_signature(&key, v.beat_body.as_bytes()), v.beat_sig_hex);
}

#[test]
fn beat_body_has_the_fields_the_box_reads() {
    let v = vectors();
    let readings = Readings { cpu: Some(12), temp: None, idle_s: Some(300), busy: false };
    let ours: serde_json::Value = serde_json::from_slice(&protocol::Beat::new("01020304", 1733200000000, readings, false).to_body()).unwrap();
    let boxes: serde_json::Value = serde_json::from_str(&v.beat_body).unwrap();
    assert_eq!(ours, boxes);
}

#[test]
fn signed_reply_is_accepted() {
    let v = vectors();
    let key = bytes::<32>(&v.expected_key_hex);
    let action = protocol::open_beat_reply(&key, 1733200000000, v.reply_body.as_bytes(), Some(&v.reply_sig_hex));
    assert_eq!(action, Ok(Action::Close));
}

#[test]
fn tampered_replies_are_refused() {
    let v = vectors();
    let key = bytes::<32>(&v.expected_key_hex);
    let seq = 1733200000000;
    let body = v.reply_body.as_bytes();
    let tampered_body = v.reply_body.replace("\"close\"", "null");
    let mut sig = bytes::<32>(&v.reply_sig_hex);
    sig[31] ^= 0x01;
    let open = |seq, body: &[u8], sig: Option<&str>| protocol::open_beat_reply(&key, seq, body, sig);
    assert_eq!(open(seq, tampered_body.as_bytes(), Some(&v.reply_sig_hex)), Err(BeatReplyError::BadSignature));
    assert_eq!(open(seq, body, Some(&hex::encode(sig))), Err(BeatReplyError::BadSignature));
    assert_eq!(open(seq, body, None), Err(BeatReplyError::BadSignature));
    assert_eq!(open(seq, body, Some("not hex")), Err(BeatReplyError::BadSignature));
    assert_eq!(open(seq + 1, body, Some(&v.reply_sig_hex)), Err(BeatReplyError::WrongSeq));
}

#[test]
fn reply_signed_with_another_key_is_refused() {
    let v = vectors();
    let mut key = bytes::<32>(&v.expected_key_hex);
    key[0] ^= 0x01;
    let action = protocol::open_beat_reply(&key, 1733200000000, v.reply_body.as_bytes(), Some(&v.reply_sig_hex));
    assert_eq!(action, Err(BeatReplyError::BadSignature));
}

#[test]
fn reply_without_action_means_nothing_to_do() {
    let v = vectors();
    let key = bytes::<32>(&v.expected_key_hex);
    let body = br#"{"seq": 5, "action": null}"#;
    let sig = hex::encode(protocol::hmac_sha256(&key, &[b"reply\n", body]));
    assert_eq!(protocol::open_beat_reply(&key, 5, body, Some(&sig)), Ok(Action::Nothing));
}

#[test]
fn seq_always_grows() {
    assert_eq!(protocol::next_seq(1000, 999), 1000);
    assert_eq!(protocol::next_seq(1000, 1000), 1001);
    assert_eq!(protocol::next_seq(500, 1000), 1001);
}

#[test]
fn error_word_is_read_from_error_replies() {
    assert_eq!(protocol::error_word(br#"{"error": "unknown_agent"}"#).as_deref(), Some("unknown_agent"));
    assert_eq!(protocol::error_word(b"<html>"), None);
}
