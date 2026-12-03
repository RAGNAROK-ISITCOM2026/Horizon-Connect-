// The agent's window. All state lives in the Rust shell; this page shows the Status it
// sends (command "status" and event "status") and forwards the user's clicks.
'use strict';

const { invoke } = window.__TAURI__.core;
const { listen } = window.__TAURI__.event;

const $ = (id) => document.getElementById(id);
const LINK_WORDS = { not_paired: 'Not paired', connecting: 'Connecting…', online: 'Online', offline: 'Offline' };

function viewFor(status) {
  if (status.closing_in !== null || status.close_error !== null) return 'closing';
  return status.box_ip === null ? 'pairing' : 'status';
}

function showView(name) {
  for (const view of ['pairing', 'status', 'closing']) {
    $(`view-${view}`).hidden = view !== name;
  }
}

function render(status) {
  showView(viewFor(status));
  $('box-ip').textContent = status.box_ip ?? '—';
  $('link-text').textContent = LINK_WORDS[status.link] ?? status.link;
  $('link-dot').className = `dot ${status.link}`;
  $('link-reason').textContent = status.link === 'offline' ? (status.reason ?? '') : '';
  if (status.closing_in !== null) $('seconds').textContent = String(status.closing_in);
  const failed = status.close_error !== null;
  $('closing-text').hidden = failed;
  $('close-error').hidden = !failed;
  $('close-error').textContent = status.close_error ?? '';
  $('shutdown-button').textContent = failed ? 'Try again' : 'Shut down now';
}

function say(id, text, isError) {
  $(id).textContent = text;
  $(id).classList.toggle('error', Boolean(isError));
}

// "abcd1234" -> "ABCD 1234": capitals, letters and digits only, a space in the middle.
function formatCode(typed) {
  const chars = typed.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
  return chars.length > 4 ? `${chars.slice(0, 4)} ${chars.slice(4)}` : chars;
}

async function pair(event) {
  event.preventDefault();
  const button = $('pair-button');
  button.disabled = true;
  say('pair-message', 'Talking to the box…', false);
  try {
    render(await invoke('pair', { code: $('code').value, name: $('name').value }));
    say('pair-message', '', false);
    $('code').value = '';
  } catch (error) {
    say('pair-message', String(error), true);
  } finally {
    button.disabled = false;
  }
}

// Two clicks to forget, so a stray click doesn't unpair the PC.
let isForgetArmed = false;
async function forget() {
  const button = $('forget-button');
  if (!isForgetArmed) {
    isForgetArmed = true;
    button.textContent = 'Click again to forget';
    setTimeout(() => { isForgetArmed = false; button.textContent = 'Forget this box'; }, 4000);
    return;
  }
  try {
    render(await invoke('forget'));
    say('status-message', '', false);
  } catch (error) {
    say('status-message', String(error), true);
  }
}

async function refresh() {
  render(await invoke('status'));
}

async function start() {
  $('code').addEventListener('input', (e) => { e.target.value = formatCode(e.target.value); });
  $('pair-form').addEventListener('submit', pair);
  $('forget-button').addEventListener('click', forget);
  $('keep-button').addEventListener('click', async () => render(await invoke('cancel_close')));
  // A failure comes back through the "status" event as close_error.
  $('shutdown-button').addEventListener('click', () => invoke('shutdown_now').catch(() => {}));
  // The window may have been hidden while events were sent: re-read when it comes back.
  window.addEventListener('focus', refresh);
  await listen('status', (event) => render(event.payload));
  $('name').value = await invoke('default_name');
  await refresh();
}

start().catch((error) => say('pair-message', `Agent error: ${error}`, true));
