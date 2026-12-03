# Ragnarok agent

A small desktop app (Tauri 2, Rust + plain HTML) for Windows and Linux PCs. You pair it once with the
Ragnarok box: on the box, open **SETTINGS → ADD AGENT** and type the 8-character code it shows into
the agent. After that the agent reports this PC's state to the box every 30 s. When the box sends
CLOSE, the agent shows a 60 s warning and then shuts the PC down. It lives in the system tray as the
Ragnarok mascot and starts with the system.

The box↔agent protocol is owned by [`embaded/agents.py`](../embaded/agents.py). The agent follows it;
change it there first.

## Build locally

You need Rust 1.99.1 (the version CI uses) and [Bun](https://bun.sh) 1.4.2.

On Linux (Debian/Ubuntu), install the system packages first:

```sh
sudo apt-get install build-essential pkg-config file patchelf \
  libwebkit2gtk-4.1-dev libayatana-appindicator3-dev librsvg2-dev libdbus-1-dev
```

On Windows, install Rust, Bun and Microsoft's C++ Build Tools (the "Desktop development with C++"
workload). WebView2 already ships with Windows 10/11.

```sh
cd agent
bun install
bun tauri dev      # run in development
bun tauri build    # installers in src-tauri/target/release/bundle/
```

Tests and lint, as CI runs them:

```sh
cd agent/src-tauri
cargo test --locked
cargo clippy --locked --all-targets -- -D warnings
```

CI runs them on both Linux and Windows. To check the Windows code from Linux without a Windows PC
(needs `llvm-rc` from LLVM, here LLVM 18, for the `.exe` resources):

```sh
rustup target add x86_64-pc-windows-msvc
PATH=/usr/lib/llvm-18/bin:$PATH cargo clippy --locked --target x86_64-pc-windows-msvc --all-targets -- -D warnings
```

## How to release

The version lives in one place only: `version` in [`src-tauri/Cargo.toml`](src-tauri/Cargo.toml).

1. Bump `version` in `agent/src-tauri/Cargo.toml` (for example `0.2.0`), then commit and push to `main`.
2. Tag that commit and push the tag:

   ```sh
   git tag agent-v0.2.0
   git push origin agent-v0.2.0
   ```

3. The [`agent` workflow](../.github/workflows/agent.yml) runs the tests. Then it builds the Windows
   installer (NSIS `-setup.exe`) and the Linux packages (`.deb`, `.AppImage`), and publishes them
   as the GitHub Release "Ragnarok Agent agent-v0.2.0".

The workflow stops if the tag is not `agent-v` + the Cargo.toml version.

The builds are **not code-signed**. Windows SmartScreen warns on first launch ("More info" →
"Run anyway").
