// The tray icon: the box's mascot (icons/tray-*.png, rendered from embaded/mascot.py),
// a tooltip, and a menu with the status line, "Open…" and "Quit".
use tauri::image::Image;
use tauri::menu::{Menu, MenuEvent, MenuItem, PredefinedMenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIcon, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Manager, Wry};

use crate::{Link, Status};

const TRAY_ID: &str = "main";
const MENU_OPEN: &str = "open";
const MENU_QUIT: &str = "quit";

/// The disabled first menu line, kept so its text can follow the status.
struct StatusLine(MenuItem<Wry>);

pub fn create(app: &AppHandle) -> tauri::Result<()> {
    let line = MenuItem::with_id(app, "status", "Not paired", false, None::<&str>)?;
    let open = MenuItem::with_id(app, MENU_OPEN, "Open…", true, None::<&str>)?;
    let quit = MenuItem::with_id(app, MENU_QUIT, "Quit", true, None::<&str>)?;
    let separator = PredefinedMenuItem::separator(app)?;
    let menu = Menu::with_items(app, &[&line, &separator, &open, &quit])?;
    TrayIconBuilder::with_id(TRAY_ID)
        .icon(tauri::include_image!("icons/tray-unpaired.png"))
        .tooltip("Ragnarok Agent")
        .menu(&menu)
        // Left click opens the window; the menu stays on right click.
        .show_menu_on_left_click(false)
        .on_menu_event(on_menu)
        .on_tray_icon_event(on_click)
        .build(app)?;
    app.manage(StatusLine(line));
    Ok(())
}

fn on_menu(app: &AppHandle, event: MenuEvent) {
    match event.id().as_ref() {
        MENU_OPEN => crate::show_main_window(app),
        MENU_QUIT => app.exit(0),
        _ => {}
    }
}

/// Left click opens the window. Linux tray hosts (AppIndicator) send no clicks: "Open…" covers them.
fn on_click(tray: &TrayIcon, event: TrayIconEvent) {
    if let TrayIconEvent::Click { button: MouseButton::Left, button_state: MouseButtonState::Up, .. } = event {
        crate::show_main_window(tray.app_handle());
    }
}

/// Short status words shared by the tooltip and the menu line.
fn status_words(status: &Status) -> String {
    if let Some(seconds) = status.closing_in {
        return format!("Closing in {seconds} s");
    }
    match status.link {
        Link::NotPaired => "Not paired".into(),
        Link::Connecting => "Connecting…".into(),
        Link::Online => "Online".into(),
        Link::Offline => "Offline".into(),
    }
}

fn icon_for(status: &Status) -> Image<'static> {
    if status.closing_in.is_some() {
        return tauri::include_image!("icons/tray-closing.png");
    }
    match status.link {
        Link::NotPaired => tauri::include_image!("icons/tray-unpaired.png"),
        Link::Online => tauri::include_image!("icons/tray-online.png"),
        Link::Connecting | Link::Offline => tauri::include_image!("icons/tray-offline.png"),
    }
}

/// Puts the status on the tray. Fails open with a log line: the tray is informational and the
/// window shows the same status.
pub fn show_status(app: &AppHandle, status: &Status) {
    let words = status_words(status);
    if let Some(line) = app.try_state::<StatusLine>() {
        if let Err(e) = line.0.set_text(&words) {
            eprintln!("ragnarok-agent: could not update the tray menu: {e}");
        }
    }
    let Some(tray) = app.tray_by_id(TRAY_ID) else { return };
    let tooltip = format!("Ragnarok Agent — {words}");
    let updated = tray.set_icon(Some(icon_for(status))).and_then(|_| tray.set_tooltip(Some(tooltip)));
    if let Err(e) = updated {
        eprintln!("ragnarok-agent: could not update the tray icon: {e}");
    }
}
