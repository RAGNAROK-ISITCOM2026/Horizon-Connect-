// What this phone remembers about pairing: its own ID (which the box remembers after the code),
// and the box it paired with, so the app can connect to it without searching again.
// Kept in expo-secure-store, like the saved Wi-Fi passwords.

import * as SecureStore from 'expo-secure-store';

import type { FoundBox } from '../ble/boxConnection';

const PHONE_ID_KEY = 'pairing.phoneId';
const BOX_KEY = 'pairing.box';
const PHONE_ID_LENGTH = 16;

let phoneIdForThisRun: string | null = null;

/** This phone's ID for the box, created the first time and kept after that. */
export async function getPhoneId(): Promise<string> {
  if (phoneIdForThisRun) {
    return phoneIdForThisRun;
  }
  // Fails open: if the store can't be read or written, a new ID is used for this run;
  // the box then just asks for the code again.
  let phoneId = await SecureStore.getItemAsync(PHONE_ID_KEY).catch(() => null);
  if (!phoneId || !/^[0-9a-f]{16}$/.test(phoneId)) {
    phoneId = makePhoneId();
    await SecureStore.setItemAsync(PHONE_ID_KEY, phoneId).catch(() => undefined);
  }
  phoneIdForThisRun = phoneId;
  return phoneId;
}

// Math.random, because the app has no secure random source without adding a package. Acceptable
// here: the Bluetooth link is unencrypted, so the ID is not secret from a sniffer anyway (accepted
// limit, see embaded/ble_setup.py), and guessing 64 bits over Bluetooth while PAIRING is open is not practical.
function makePhoneId(): string {
  let id = '';
  for (let i = 0; i < PHONE_ID_LENGTH; i++) {
    id += Math.floor(Math.random() * 16).toString(16);
  }
  return id;
}

/** The box this phone paired with, or null. */
export async function loadRememberedBox(): Promise<FoundBox | null> {
  // Fails open: an unreadable entry means no remembered box; the user searches instead.
  try {
    const saved: unknown = JSON.parse((await SecureStore.getItemAsync(BOX_KEY)) ?? 'null');
    const box = saved as Partial<FoundBox> | null;
    return box && typeof box.id === 'string' && typeof box.name === 'string' ? { id: box.id, name: box.name } : null;
  } catch {
    return null;
  }
}

export async function rememberBox(box: FoundBox): Promise<void> {
  // Fails open: the setup still works; the user only has to search for the box next time.
  await SecureStore.setItemAsync(BOX_KEY, JSON.stringify({ id: box.id, name: box.name })).catch(() => undefined);
}

/** Forgets the remembered box. Returns false if it couldn't be deleted, so the screen can say so. */
export async function forgetRememberedBox(): Promise<boolean> {
  // Fails closed: never show the box as forgotten while it is still stored.
  try {
    await SecureStore.deleteItemAsync(BOX_KEY);
    return true;
  } catch {
    return false;
  }
}
