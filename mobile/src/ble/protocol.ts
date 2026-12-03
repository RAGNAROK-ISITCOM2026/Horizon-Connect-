// The Bluetooth setup protocol between this app and the box.
// The box side is embaded/ble_setup.py: the IDs, limits and status words must stay the same in both.

export const SERVICE_UUID = 'fb4fe225-8b70-4d44-aba8-6e8c5b95ea5c';
export const CREDENTIALS_UUID = 'f738913e-ebd2-424b-94b7-67f13dd51ad4';
export const STATUS_UUID = 'a0aeeb55-470c-4690-91d2-3369d58fbbc8';

export const BOX_NAME_PREFIX = 'RAGNAROK-';
export const MTU = 185; // the credentials must fit in one write
export const CREDENTIALS_MAX_BYTES = 160;

const STATUSES = [
  'waiting', 'paired', 'rejected', 'bad_request',
  'connecting', 'connected', 'wrong_password', 'not_found', 'failed',
] as const;
export type BoxStatus = (typeof STATUSES)[number];

export const FINAL_STATUSES: readonly BoxStatus[] = ['connected', 'wrong_password', 'not_found', 'failed'];

export interface WifiCredentials {
  ssid: string;
  password: string;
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

/** The credentials as the Base64 value the box expects. Throws if they are too long to send. */
export function encodeCredentials(credentials: WifiCredentials): string {
  const bytes = utf8Encode(JSON.stringify({ ssid: credentials.ssid, password: credentials.password }));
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
