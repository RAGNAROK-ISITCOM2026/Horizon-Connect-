// Wi-Fi passwords typed before, one per network name, kept in the phone's encrypted storage
// (expo-secure-store: Android Keystore). Saved only after a box joined the network with it.

import * as SecureStore from 'expo-secure-store';

// SecureStore keys only allow letters, digits, '.', '-' and '_', so the name is stored as hex code points.
function keyFor(ssid: string): string {
  return 'wifi.' + Array.from(ssid, (char) => (char.codePointAt(0) ?? 0).toString(16)).join('-');
}

/** The saved password for this network, or null if there is none. */
export async function loadPassword(ssid: string): Promise<string | null> {
  // Fails open: if the store can't be read, the user just types the password.
  try {
    return await SecureStore.getItemAsync(keyFor(ssid));
  } catch {
    return null;
  }
}

/** Saves the password. Returns false if it couldn't be saved. */
export async function savePassword(ssid: string, password: string): Promise<boolean> {
  // Fails open: the box is already set up; only the convenience of not typing next time is lost.
  try {
    await SecureStore.setItemAsync(keyFor(ssid), password);
    return true;
  } catch {
    return false;
  }
}

/** Deletes the saved password. Returns false if it couldn't be deleted, so the screen can say so. */
export async function forgetPassword(ssid: string): Promise<boolean> {
  // Fails closed: never tell the user a password is gone while it is still stored.
  try {
    await SecureStore.deleteItemAsync(keyFor(ssid));
    return true;
  } catch {
    return false;
  }
}
