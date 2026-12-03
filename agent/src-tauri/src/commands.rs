// Commands the window invokes.
use tauri::{AppHandle, Manager, State};

use crate::{box_link, metrics, store, Link, ShellState, Status};

#[tauri::command]
pub fn status(state: State<'_, ShellState>) -> Status {
    state.snapshot()
}

#[tauri::command]
pub fn default_name() -> String {
    metrics::default_pc_name()
}

/// Pairs with the box showing `code`, then wakes the loop so the first beat goes out at once.
/// The code goes to the core as typed: box_link owns its format (embaded/agents.py read_code).
#[tauri::command]
pub async fn pair(app: AppHandle, code: String, name: String) -> Result<Status, String> {
    let name = name.trim();
    if name.is_empty() {
        return Err("Give this PC a name".into());
    }
    let pairing = box_link::pair(&code, name).await?;
    let box_ip = pairing.box_ip.to_string();
    let shared = app.state::<ShellState>().shared.clone();
    crate::set_shared_pairing(&shared, Some(pairing));
    shared.wake.notify_one();
    Ok(crate::update_status(&app, |s| {
        s.link = Link::Connecting;
        s.reason = None;
        s.box_ip = Some(box_ip);
    }))
}

/// Forgets the box. Fails closed: if the store refuses or can't run, the PC stays paired and
/// the error is shown. Runs off the main thread: the keychain may wait on D-Bus or a prompt.
#[tauri::command]
pub async fn forget(app: AppHandle) -> Result<Status, String> {
    store::off_runtime(store::forget)
        .await
        .ok_or("Couldn't reach the pairing store; the box is still paired")??;
    let shared = app.state::<ShellState>().shared.clone();
    crate::set_shared_pairing(&shared, None);
    Ok(crate::update_status(&app, |s| *s = Status::from_pairing(None)))
}

#[tauri::command]
pub fn cancel_close(app: AppHandle) -> Status {
    crate::cancel_close(&app)
}

#[tauri::command]
pub fn shutdown_now(app: AppHandle) -> Result<(), String> {
    crate::shut_down(&app)
}
