//! Turning this PC off when the box asks (after the shell's countdown).

use std::io;
use std::process::Command;

/// Shuts this PC down now (Windows: shutdown /s /t 0, Linux: systemctl poweroff).
pub fn shutdown_now() -> io::Result<()> {
    let status = shutdown_command().status()?;
    if status.success() {
        return Ok(());
    }
    // A refusal (no permission, an inhibitor) is reported, not hidden: the shell tells the user.
    Err(io::Error::other(format!("the shutdown command failed ({status})")))
}

#[cfg(windows)]
fn shutdown_command() -> Command {
    use std::os::windows::process::CommandExt;
    // The agent has no console; without this flag Windows flashes one up for shutdown.exe.
    const CREATE_NO_WINDOW: u32 = 0x0800_0000;
    let mut command = Command::new("shutdown");
    command.args(["/s", "/t", "0"]).creation_flags(CREATE_NO_WINDOW);
    command
}

#[cfg(not(windows))]
fn shutdown_command() -> Command {
    // systemd-logind lets the active local session's user power off without root (polkit).
    let mut command = Command::new("systemctl");
    command.arg("poweroff");
    command
}
