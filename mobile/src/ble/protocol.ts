// The Bluetooth setup protocol between this app and the box.
// The box side is embaded/ble_setup.py: the IDs, limits and status words must stay the same in both.

export const SERVICE_UUID = 'fb4fe225-8b70-4d44-aba8-6e8c5b95ea5c';
export const CREDENTIALS_UUID = 'f738913e-ebd2-424b-94b7-67f13dd51ad4';
export const STATUS_UUID = 'a0aeeb55-470c-4690-91d2-3369d58fbbc8';
export const NETWORKS_UUID = '22f7719a-c7fb-4299-b269-dd10d85d674b';

export const BOX_NAME_PREFIX = 'RAGNAROK-';
export const MTU = 185; // the credentials must fit in one write
export const CREDENTIALS_MAX_BYTES = 180;

const STATUSES = [
  // rejected: the box doesn't know this phone and no code was sent.
  'waiting', 'paired', 'rejected', 'wrong_code', 'too_many_tries', 'bad_request',
  'connecting', 'connected', 'wrong_password', 'not_found', 'failed',
] as const;
export type BoxStatus = (typeof STATUSES)[number];

export const FINAL_STATUSES: readonly BoxStatus[] = ['connected', 'wrong_password', 'not_found', 'failed'];

/** A network the box can see (the box only uses 2.4 GHz). */
export interface WifiNetwork {
  ssid: string;
  rssi: number; // signal in dBm: -50 is strong, -80 is weak
  isOpen: boolean;
}

export interface WifiCredentials {
  ssid: string;
  password: string;
}

/**
 * Who is sending: pairing is done by this app, not by Android. The first time, the code shown on the
 * box proves the user is in front of it; then the box remembers phoneId and the code is null.
 */
export interface PhonePairing {
  phoneId: string; // 16 lowercase hex characters
  code: string | null;
}

/** Why the box would refuse this code, or null if it is 6 digits. */
export function findCodeProblem(code: string): string | null {
  return /^\d{6}$/.test(code) ? null : 'Type the 6-digit code shown on the box.';
}

/** Why the box would refuse these credentials, or null if they are fine (same rules as ble_setup.py). */
export function findCredentialsProblem({ ssid, password }: WifiCredentials): string | null {
  const ssidBytes = utf8Encode(ssid).length;
  if (ssidBytes < 1 || ssidBytes > 32) {
    return 'The network name must be 1 to 32 characters.';
  }
  if (password.length > 0 && (password.length < 8 || password.length > 63)) {
    return 'The password must be 8 to 63 characters (or empty for an open network).';
  }
  return null;
}

/** The request as the Base64 value the box expects. Throws if it is too long to send. */
export function encodeCredentials(credentials: WifiCredentials, pairing: PhonePairing): string {
  const request = { ssid: credentials.ssid, password: credentials.password, phone: pairing.phoneId };
  const bytes = utf8Encode(JSON.stringify(pairing.code === null ? request : { ...request, code: pairing.code }));
  if (bytes.length > CREDENTIALS_MAX_BYTES) {
    throw new Error('The network name and password are too long to send.');
  }
  return toBase64(bytes);
}

/** The status word in a Base64 characteristic value, or null if it isn't one the app knows. */
export function decodeStatus(valueBase64: string): BoxStatus | null {
  const text = String.fromCharCode(...fromBase64(valueBase64));
  return (STATUSES as readonly string[]).includes(text) ? (text as BoxStatus) : null;
}

/** The box's network list: JSON [[name, rssi, is_open 0/1], ...], strongest first. */
export function decodeNetworks(valueBase64: string): WifiNetwork[] {
  let rows: unknown;
  // Fails open: an unreadable list means an empty one, and the user types the network name instead.
  try {
    rows = JSON.parse(utf8Decode(fromBase64(valueBase64)));
  } catch {
    return [];
  }
  if (!Array.isArray(rows)) {
    return [];
  }
  return rows.flatMap((row: unknown) =>
    Array.isArray(row) && typeof row[0] === 'string' && typeof row[1] === 'number'
      ? [{ ssid: row[0], rssi: row[1], isOpen: row[2] === 1 }]
      : [],
  );
}

// ───────── Bytes ─────────
// Written here instead of relying on TextEncoder/btoa, so the encoding doesn't depend on
// which globals the JavaScript engine provides.

function utf8Encode(text: string): number[] {
  const bytes: number[] = [];
  for (const char of text) {
    const code = char.codePointAt(0) ?? 0;
    if (code < 0x80) {
      bytes.push(code);
    } else if (code < 0x800) {
      bytes.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
    } else if (code < 0x10000) {
      bytes.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
    } else {
      bytes.push(0xf0 | (code >> 18), 0x80 | ((code >> 12) & 0x3f), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
    }
  }
  return bytes;
}

function utf8Decode(bytes: number[]): string {
  let text = '';
  for (let i = 0; i < bytes.length; ) {
    const first = bytes[i];
    const length = first < 0x80 ? 1 : first < 0xe0 ? 2 : first < 0xf0 ? 3 : 4;
    let code = length === 1 ? first : first & (0xff >> (length + 1));
    for (let k = 1; k < length; k++) {
      code = (code << 6) | ((bytes[i + k] ?? 0) & 0x3f);
    }
    text += String.fromCodePoint(code);
    i += length;
  }
  return text;
}

const BASE64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

function toBase64(bytes: number[]): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const [a, b, c] = [bytes[i], bytes[i + 1], bytes[i + 2]];
    const chunk = (a << 16) | ((b ?? 0) << 8) | (c ?? 0);
    out += BASE64[(chunk >> 18) & 63] + BASE64[(chunk >> 12) & 63];
    out += b === undefined ? '=' : BASE64[(chunk >> 6) & 63];
    out += c === undefined ? '=' : BASE64[chunk & 63];
  }
  return out;
}

function fromBase64(text: string): number[] {
  const bytes: number[] = [];
  let buffer = 0;
  let bits = 0;
  for (const char of text.replace(/=+$/, '')) {
    const value = BASE64.indexOf(char);
    if (value < 0) {
      continue;
    }
    buffer = (buffer << 6) | value;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      bytes.push((buffer >> bits) & 0xff);
    }
  }
  return bytes;
}
