// Ragnarok PC agent. Core (no Tauri): protocol, box_link, metrics, power, store, beat_loop.
// Shell (Tauri): this file, tray, commands.

pub mod beat_loop;
pub mod box_link;
pub mod metrics;
pub mod power;
pub mod protocol;
pub mod store;

mod commands;
mod tray;

use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::{Arc, Mutex, MutexGuard, PoisonError};
use std::time::Duration;

use serde::Serialize;
use tauri::{AppHandle, Emitter, Manager, RunEvent, WindowEvent};
use tauri_plugin_autostart::{MacosLauncher, ManagerExt};

use beat_loop::{Event, Shared};
use store::Pairing;

/// Seconds between the box's close request and the shutdown. The maintainer chose 60 s for
/// the demo on 2026-12-03: long enough to notice the window and press "Keep it on".
const CLOSE_WARNING_S: u32 = 60;

/// The window label declared in tauri.conf.json.
const MAIN_WINDOW: &str = "main";

/// Name of the webview event carrying a fresh [`Status`].
const STATUS_EVENT: &str = "status";

/// What the shell knows about the link to the box.
#[derive(Clone, Copy, Debug, PartialEq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum Link {
    NotPaired,
    /// Paired, no beat answered yet since start or pairing.
    Connecting,
    Online,
    Offline,
}

/// Everything the window and the tray show. The UI picks its view from it:
/// closing if `closing_in` or `close_error` is set, pairing if `box_ip` is None, status otherwise.
#[derive(Clone, Debug, Serialize)]
pub struct Status {
    pub link: Link,
    /// Why the box is offline, as the core worded it.
    pub reason: Option<String>,
    pub box_ip: Option<String>,
    /// Seconds before shutdown while the countdown runs.
    pub closing_in: Option<u32>,
    /// Set when the shutdown command failed: the PC is still on and the user must be told.
    pub close_error: Option<String>,
}

impl Status {
    fn from_pairing(pairing: Option<&Pairing>) -> Status {
        let box_ip = pairing.map(|p| p.box_ip.to_string());
        let link = if box_ip.is_some() { Link::Connecting } else { Link::NotPaired };
        Status { link, reason: None, box_ip, closing_in: None, close_error: None }
    }
}

/// Shell state managed by Tauri, shared by the loop's callback, the commands and the tray.
pub struct ShellState {
    pub shared: Arc<Shared>,
    status: Mutex<Status>,
    /// Bumped to cancel a running countdown: a countdown stops when the value it started with is gone.
    close_generation: AtomicU64,
}

impl ShellState {
    /// The status lock. A poisoned lock is recovered (fails open): the status is display data
    /// rewritten whole on every event, so a panic elsewhere must not freeze the tray and window.
    fn status(&self) -> MutexGuard<'_, Status> {
        self.status.lock().unwrap_or_else(PoisonError::into_inner)
    }

    pub fn snapshot(&self) -> Status {
        self.status().clone()
    }
}

/// Sets the pairing the beat loop uses. Poison recovered (fails open): the value is replaced
/// whole, so whatever a panicking holder left half-done is overwritten.
pub fn set_shared_pairing(shared: &Shared, pairing: Option<Pairing>) {
    *shared.pairing.lock().unwrap_or_else(PoisonError::into_inner) = pairing;
}

/// Applies `change` to the status, then pushes the result to the tray and the window.
pub fn update_status(app: &AppHandle, change: impl FnOnce(&mut Status)) -> Status {
    let state = app.state::<ShellState>();
    let status = {
        let mut guard = state.status();
        change(&mut guard);
        guard.clone()
    };
    tray::show_status(app, &status);
    // Fails open: a window that missed one event re-reads the status when it is next shown.
    if let Err(e) = app.emit(STATUS_EVENT, &status) {
        eprintln!("ragnarok-agent: could not send the status to the window: {e}");
    }
    status
}

/// Shows, unminimizes and focuses the main window. Fails open with a log line: the tray
/// keeps working and the user can retry from its menu.
pub fn show_main_window(app: &AppHandle) {
    let Some(window) = app.get_webview_window(MAIN_WINDOW) else {
        eprintln!("ragnarok-agent: the main window is missing");
        return;
    };
    let shown = window.show().and_then(|_| window.unminimize()).and_then(|_| window.set_focus());
    if let Err(e) = shown {
        eprintln!("ragnarok-agent: could not show the window: {e}");
    }
}

/// Keeps the window above others during the countdown. Fails open with a log line: the
/// window is still shown, only possibly behind another one.
fn set_on_top(app: &AppHandle, is_on_top: bool) {
    let Some(window) = app.get_webview_window(MAIN_WINDOW) else { return };
    if let Err(e) = window.set_always_on_top(is_on_top) {
        eprintln!("ragnarok-agent: could not change always-on-top: {e}");
    }
}

/// Reacts to what the beat loop reports.
fn on_loop_event(app: &AppHandle, event: Event) {
    match event {
        Event::Online => {
            update_status(app, |s| {
                s.link = Link::Online;
                s.reason = None;
            });
        }
        Event::Offline(reason) => {
            update_status(app, |s| {
                s.link = Link::Offline;
                s.reason = Some(reason);
            });
        }
        Event::Unpaired => {
            // The loop owns forgetting the pairing; the shell only asks the user to pair again.
            update_status(app, |s| *s = Status::from_pairing(None));
            show_main_window(app);
        }
        Event::CloseRequested => begin_close(app),
    }
}

/// Starts the shutdown countdown unless one is already running (the box may repeat its request).
fn begin_close(app: &AppHandle) {
    let state = app.state::<ShellState>();
    if state.shared.closing.swap(true, Ordering::SeqCst) {
        return;
    }
    // Wake the loop so the box sees "closing" now rather than at the next 30 s beat.
    state.shared.wake.notify_one();
    let generation = state.close_generation.fetch_add(1, Ordering::SeqCst) + 1;
    update_status(app, |s| {
        s.closing_in = Some(CLOSE_WARNING_S);
        s.close_error = None;
    });
    show_main_window(app);
    set_on_top(app, true);
    let app = app.clone();
    tauri::async_runtime::spawn(async move { count_down(app, generation).await });
}

/// True while the countdown started as `generation` is still the current one.
fn is_current_close(app: &AppHandle, generation: u64) -> bool {
    app.state::<ShellState>().close_generation.load(Ordering::SeqCst) == generation
}

async fn count_down(app: AppHandle, generation: u64) {
    for seconds_left in (1..=CLOSE_WARNING_S).rev() {
        if !is_current_close(&app, generation) {
            return;
        }
        update_status(&app, |s| s.closing_in = Some(seconds_left));
        tokio::time::sleep(Duration::from_secs(1)).await;
    }
    if is_current_close(&app, generation) {
        // An Err is already shown in the window by shut_down; nobody else is waiting for it.
        let _shown_in_window = shut_down(&app);
    }
}

/// Stops any countdown and tells the box this PC stays on.
pub fn cancel_close(app: &AppHandle) -> Status {
    let state = app.state::<ShellState>();
    state.close_generation.fetch_add(1, Ordering::SeqCst);
    state.shared.closing.store(false, Ordering::SeqCst);
    state.shared.wake.notify_one();
    set_on_top(app, false);
    update_status(app, |s| {
        s.closing_in = None;
        s.close_error = None;
    })
}

/// Shuts the PC down now. Fails closed: if the OS refuses, the PC stays on, the window
/// says so, and the box is told the PC is no longer closing, so it does not wait for a
/// shutdown that will not happen.
pub fn shut_down(app: &AppHandle) -> Result<(), String> {
    let state = app.state::<ShellState>();
    state.close_generation.fetch_add(1, Ordering::SeqCst);
    let Err(e) = power::shutdown_now() else { return Ok(()) };
    let message = format!("Couldn't shut down this PC: {e}");
    state.shared.closing.store(false, Ordering::SeqCst);
    state.shared.wake.notify_one();
    update_status(app, |s| {
        s.closing_in = None;
        s.close_error = Some(message.clone());
    });
    show_main_window(app);
    Err(message)
}

/// Starts with the system. Fails open with a log line: the agent still works when started by hand.
fn ensure_autostart(app: &AppHandle) {
    let autostart = app.autolaunch();
    match autostart.is_enabled() {
        Ok(true) => {}
        Ok(false) => {
            if let Err(e) = autostart.enable() {
                eprintln!("ragnarok-agent: could not enable start with the system: {e}");
            }
        }
        Err(e) => eprintln!("ragnarok-agent: could not read the start-with-the-system setting: {e}"),
    }
}

fn setup(app: &AppHandle) -> tauri::Result<()> {
    tray::create(app)?;
    ensure_autostart(app);
    let state = app.state::<ShellState>();
    let shared = state.shared.clone();
    let is_paired = state.snapshot().box_ip.is_some();
    tray::show_status(app, &state.snapshot());
    let handle = app.clone();
    tauri::async_runtime::spawn(beat_loop::run(shared, move |event| on_loop_event(&handle, event)));
    if !is_paired {
        show_main_window(app);
    }
    Ok(())
}

pub fn run() {
    let pairing = store::load();
    let state = ShellState {
        status: Mutex::new(Status::from_pairing(pairing.as_ref())),
        shared: Shared::new(pairing),
        close_generation: AtomicU64::new(0),
    };
    tauri::Builder::default()
        // First plugin, as the plugin requires: a second launch only brings this window up.
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| show_main_window(app)))
        // The launcher kind only matters on macOS, which the agent does not target.
        .plugin(tauri_plugin_autostart::init(MacosLauncher::LaunchAgent, None))
        .manage(state)
        .invoke_handler(tauri::generate_handler![
            commands::status,
            commands::pair,
            commands::forget,
            commands::default_name,
            commands::cancel_close,
            commands::shutdown_now,
        ])
        .on_window_event(|window, event| {
            // Closing the window only hides it: the agent lives on in the tray.
            if let WindowEvent::CloseRequested { api, .. } = event {
                api.prevent_close();
                if let Err(e) = window.hide() {
                    eprintln!("ragnarok-agent: could not hide the window: {e}");
                }
            }
        })
        .setup(|app| Ok(setup(app.handle())?))
        .build(tauri::generate_context!())
        .expect("Tauri app could not be built: check tauri.conf.json and the icons")
        .run(|_app, event| {
            // No window visible must not end the agent; only the tray's Quit (an exit with a code) does.
            if let RunEvent::ExitRequested { code: None, api, .. } = event {
                api.prevent_exit();
            }
        });
}
