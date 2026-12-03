//! The heartbeat: one signed beat to the box every 30 s while paired, and what the box answers.
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex, MutexGuard};
use std::time::{Duration, SystemTime, UNIX_EPOCH};

use crate::box_link::{self, BeatOutcome};
use crate::metrics::Sampler;
use crate::protocol::{self, Action, Beat};
use crate::store::{self, Pairing};

/// The box counts a PC as off after 90 s without a beat (embaded/agents.py ONLINE_MS): 30 s
/// leaves room for two lost beats.
const BEAT_PERIOD: Duration = Duration::from_secs(30);

/// Shared between the beat loop and the Tauri shell.
pub struct Shared {
    /// None until paired; the loop idles while None.
    pub pairing: Mutex<Option<Pairing>>,
    /// True while the shell shows the 60 s close countdown; sent to the box as "closing".
    pub closing: AtomicBool,
    /// Wakes the loop at once (after pairing, after a cancel) instead of waiting for the next 30 s tick.
    /// Use `notify_one()`: it is remembered if the loop is busy beating, `notify_waiters()` is not.
    pub wake: tokio::sync::Notify,
}

impl Shared {
    pub fn new(pairing: Option<Pairing>) -> Arc<Shared> {
        Arc::new(Shared {
            pairing: Mutex::new(pairing),
            closing: AtomicBool::new(false),
            wake: tokio::sync::Notify::new(),
        })
    }

    fn lock_pairing(&self) -> MutexGuard<'_, Option<Pairing>> {
        // Fails open: a panic elsewhere while holding the lock can't leave a half-written
        // Option<Pairing> (it is replaced whole), so the value is still good to use.
        self.pairing.lock().unwrap_or_else(|poisoned| poisoned.into_inner())
    }
}

/// What the loop reports to the shell.
#[derive(Debug, Clone, PartialEq)]
pub enum Event {
    /// A beat was accepted by the box.
    Online,
    /// The box couldn't be reached or refused for a temporary reason; text says why.
    Offline(String),
    /// The box doesn't know this PC any more (removed on the box or RESET FACTORY): pair again.
    Unpaired,
    /// The box asked to close this PC.
    CloseRequested,
}

/// Runs forever: one beat every 30 s while paired. Never panics on network errors.
/// A beat answered with a close request emits Online, then CloseRequested.
pub async fn run(shared: Arc<Shared>, on_event: impl Fn(Event) + Send + Sync + 'static) {
    let mut sampler = Sampler::new();
    let mut last_seq = 0;
    loop {
        let Some(pairing) = shared.lock_pairing().clone() else {
            shared.wake.notified().await;
            continue;
        };
        last_seq = protocol::next_seq(unix_ms(), last_seq);
        let beat = Beat::new(&pairing.id, last_seq, sampler.sample(), shared.closing.load(Ordering::SeqCst));
        for event in beat_once(&shared, &pairing, &beat).await {
            on_event(event);
        }
        // Err only means the period ran out: that is the normal 30 s tick.
        let _ = tokio::time::timeout(BEAT_PERIOD, shared.wake.notified()).await;
    }
}

/// Sends one beat and turns the outcome into events, unpairing if the box forgot this PC.
async fn beat_once(shared: &Shared, pairing: &Pairing, beat: &Beat) -> Vec<Event> {
    // Fails open: without a client the loop reports Offline and tries again next period.
    let client = match box_link::new_client() {
        Ok(client) => client,
        Err(text) => return vec![Event::Offline(text)],
    };
    match box_link::send_beat(&client, pairing, beat).await {
        BeatOutcome::Accepted(Action::Nothing) => vec![Event::Online],
        BeatOutcome::Accepted(Action::Close) => vec![Event::Online, Event::CloseRequested],
        BeatOutcome::Failed(reason) => vec![Event::Offline(reason)],
        BeatOutcome::UnknownAgent => unpair(shared, &pairing.id).await,
    }
}

/// Drops the pairing the box no longer knows, unless the user paired again meanwhile.
async fn unpair(shared: &Shared, forgotten_id: &str) -> Vec<Event> {
    {
        let mut current = shared.lock_pairing();
        // A new pairing made while this beat was in flight must survive the old one's 401.
        if current.as_ref().map(|p| p.id.as_str()) != Some(forgotten_id) {
            return Vec::new();
        }
        *current = None;
    }
    // Fails open for the app, loudly in the log: the PC shows as unpaired either way, and a key
    // left in the keychain is useless since the box deleted its copy. The next pairing
    // overwrites it.
    match store::off_runtime(store::forget).await {
        Some(Ok(())) => {}
        Some(Err(text)) => eprintln!("beat: could not forget the old pairing - {text}"),
        None => eprintln!("beat: could not forget the old pairing - no thread to run it"),
    }
    vec![Event::Unpaired]
}

fn unix_ms() -> u64 {
    // Fails open: a clock before 1970 gives 0, and next_seq still makes seq grow by one.
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|elapsed| u64::try_from(elapsed.as_millis()).unwrap_or(u64::MAX))
        .unwrap_or(0)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::net::Ipv4Addr;

    fn pairing(id: &str) -> Pairing {
        Pairing { box_ip: Ipv4Addr::new(192, 168, 1, 2), id: id.to_owned(), key: [7; 32] }
    }

    fn assert_send<T: Send>(_: &T) {}

    #[test]
    fn the_loop_can_be_spawned_on_a_multi_thread_runtime() {
        let future = run(Shared::new(None), |_| {});
        assert_send(&future);
    }

    #[test]
    fn shared_starts_with_the_given_pairing_and_not_closing() {
        let shared = Shared::new(Some(pairing("01020304")));
        assert_eq!(shared.lock_pairing().as_ref().map(|p| p.id.clone()), Some("01020304".into()));
        assert!(!shared.closing.load(Ordering::SeqCst));
    }

    #[test]
    fn the_clock_gives_milliseconds_since_1970() {
        // 2024-12-03 in ms: any real clock is past it.
        assert!(unix_ms() > 1_733_200_000_000);
    }
}
