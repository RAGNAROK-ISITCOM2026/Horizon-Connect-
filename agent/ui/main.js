// The agent's window. All state lives in the Rust shell; this page shows the Status it
// sends (command "status" and event "status") and forwards the user's clicks.
'use strict';

const { invoke } = window.__TAURI__.core;
const { listen } = window.__TAURI__.event;

const $ = (id) => document.getElementById(id);
const STRIP_DOTS = 18;
const STRIP_STEP_MS = 70;   // same rhythm as the phone's GlyphStrip
const STRIP_TAIL = 3;
const isReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// What the OLED panel shows; the ticker redraws it.
const screen = { mood: 'look', lines: ['', ''], isLit: false };

// ───────── Which view, and what the box screen says in it ─────────
function viewFor(status) {
  if (status.closing_in !== null || status.close_error !== null) return 'closing';
  return status.box_ip === null ? 'pairing' : 'status';
}

function showView(name) {
  for (const view of ['pairing', 'status', 'closing']) $(`view-${view}`).hidden = view !== name;
  $('kicker').textContent = name === 'closing' ? 'Ragnarok · closing' : 'Ragnarok · agent';
}

// Screen text in capitals, like the box's 5×7 font.
function screenFor(view, status) {
  if (view === 'closing') {
    const seconds = status.closing_in === null ? 'ERROR' : `IN ${status.closing_in} S`;
    return { mood: 'work', lines: ['CLOSING PC', seconds], isLit: true };
  }
  if (view === 'pairing') return { mood: 'look', lines: ['ADD AGENT', typedCode() || '____ ____'], isLit: false };
  const ip = status.box_ip ?? '';
  if (status.link === 'online') return { mood: 'awake', lines: ['ONLINE', ip], isLit: true };
  if (status.link === 'offline') return { mood: 'sleep', lines: ['OFFLINE', ip], isLit: false };
  return { mood: 'look', lines: ['CONNECTING', ip], isLit: false };
}

function setScreen(next) {
  Object.assign(screen, next);
  $('oled-line-1').textContent = screen.lines[0];
  $('oled-line-2').textContent = screen.lines[1];
  $('power').classList.toggle('lit', screen.isLit);
  $('oled').setAttribute('aria-label', `Box screen: ${screen.lines.join(' ')}`);
}

// ───────── Rendering the shell's Status ─────────
let lastStatus = null;

function render(status) {
  lastStatus = status;
  const view = viewFor(status);
  showView(view);
  setScreen(screenFor(view, status));
  renderLink(status);
  renderClosing(status);
}

function renderLink(status) {
  const isOnline = status.link === 'online';
  $('box-panel').classList.toggle('live', isOnline);
  $('link-label').classList.toggle('live', isOnline);
  $('box-ip').textContent = status.box_ip ?? '—';
  const words = { online: 'Online · reports every 30 s', offline: `Offline · ${status.reason ?? ''}`, connecting: 'Connecting…' };
  $('link-text').textContent = words[status.link] ?? status.link;
  $('link-strip').hidden = status.link !== 'connecting';
}

function renderClosing(status) {
  const failed = status.close_error !== null;
  if (status.closing_in !== null) $('seconds').textContent = String(status.closing_in);
  $('countdown').hidden = failed;
  $('closing-text').hidden = failed;
  $('close-error').textContent = status.close_error ?? '';
  $('shutdown-button').textContent = failed ? 'Try again' : 'Shut down now';
}

function say(id, text) {
  $(id).textContent = text;
}

// ───────── The animations: mascot and LED strips ─────────
function buildStrip(strip) {
  for (let i = 0; i < STRIP_DOTS; i++) strip.appendChild(document.createElement('i'));
}

function drawStrip(strip, now) {
  const head = Math.floor(now / STRIP_STEP_MS) % (STRIP_DOTS + STRIP_TAIL);
  [...strip.children].forEach((dot, i) => {
    const distance = head - i;
    // With reduced motion the strip holds still, every dot half-lit (as on the phone).
    const isHead = !isReducedMotion && distance === 0;
    const isTail = isReducedMotion || (distance > 0 && distance < STRIP_TAIL);
    dot.className = isHead ? 'on' : isTail ? 'mid' : '';
  });
}

function tick() {
  // Reduced motion: the mascot holds one frame (time frozen at 0), like the phone's ticker.
  const now = isReducedMotion ? 0 : performance.now();
  drawMascot($('mascot'), screen.mood, now, screen.isLit);
  for (const strip of [$('pair-strip'), $('link-strip')]) if (!strip.hidden) drawStrip(strip, now);
}

// ───────── Pairing ─────────
// "abcd1234" -> "ABCD 1234": capitals, letters and digits only, a space in the middle.
function formatCode(typed) {
  const chars = typed.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
  return chars.length > 4 ? `${chars.slice(0, 4)} ${chars.slice(4)}` : chars;
}

function typedCode() {
  return $('code').value;
}

async function pair(event) {
  event.preventDefault();
  $('pair-button').disabled = true;
  $('pair-strip').hidden = false;
  say('pair-message', '');
  try {
    const status = await invoke('pair', { code: $('code').value, name: $('name').value });
    $('code').value = '';
    render(status);
  } catch (error) {
    say('pair-message', String(error));
  } finally {
    $('pair-button').disabled = false;
    $('pair-strip').hidden = true;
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
    say('status-message', '');
  } catch (error) {
    say('status-message', String(error));
  }
}

async function refresh() {
  render(await invoke('status'));
}

async function start() {
  buildStrip($('pair-strip'));
  buildStrip($('link-strip'));
  setInterval(tick, STRIP_STEP_MS);
  $('code').addEventListener('input', (e) => {
    e.target.value = formatCode(e.target.value);
    if (lastStatus) setScreen(screenFor(viewFor(lastStatus), lastStatus));  // the screen mirrors the code
  });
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

start().catch((error) => say('pair-message', `Agent error: ${error}`));
