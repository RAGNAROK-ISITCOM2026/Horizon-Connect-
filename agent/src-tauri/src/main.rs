// No console window on Windows in release builds: the agent lives in the tray.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    ragnarok_agent_lib::run()
}
