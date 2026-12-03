// The app's only Bluetooth module: finding boxes, connecting, and sending Wi-Fi details.
// Screens call these functions and never use react-native-ble-plx directly.

import { PermissionsAndroid, Platform } from 'react-native';
import { BleATTErrorCode, BleError, BleManager, Device, State, Subscription } from 'react-native-ble-plx';

import {
  BOX_NAME_PREFIX, BoxStatus, CREDENTIALS_UUID, MTU, SERVICE_UUID, STATUS_UUID,
  WifiCredentials, decodeStatus, encodeCredentials,
} from './protocol';

export interface FoundBox {
  id: string;
  name: string;
}

let sharedManager: BleManager | null = null;

// One BleManager for the whole app, created on first use (the library expects a single instance).
function manager(): BleManager {
  sharedManager ??= new BleManager();
  return sharedManager;
}

/** Asks Android for the Bluetooth permissions. Returns false if the user refused. */
export async function requestBluetoothPermissions(): Promise<boolean> {
  if (Platform.OS !== 'android') {
    return true;
  }
  // Android 12+ has dedicated Bluetooth permissions; older versions need location to scan.
  const needed = Number(Platform.Version) >= 31
    ? [PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN, PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT]
    : [PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION];
  const results = await PermissionsAndroid.requestMultiple(needed);
  return needed.every((permission) => results[permission] === PermissionsAndroid.RESULTS.GRANTED);
}

export async function isBluetoothOn(): Promise<boolean> {
  return (await manager().state()) === State.PoweredOn;
}

/** Scans for boxes until the returned function is called. Each box is reported once. */
export function scanForBoxes(onFound: (box: FoundBox) => void, onError: (message: string) => void): () => void {
  const seen = new Set<string>();
  manager()
    .startDeviceScan([SERVICE_UUID], null, (error, device) => {
      if (error) {
        onError(describeError(error));
        return;
      }
      if (!device || seen.has(device.id)) {
        return;
      }
      seen.add(device.id);
      onFound({ id: device.id, name: device.localName ?? device.name ?? BOX_NAME_PREFIX + '?' });
    })
    .catch((error: unknown) => onError(describeError(error)));
  return () => {
    // Fails open: if stopping the scan fails, the OS stops it when the app closes; nothing else depends on it.
    manager().stopDeviceScan().catch(() => undefined);
  };
}

/** A connection to one box, from connect to close. */
export class BoxSession {
  private constructor(
    private readonly device: Device,
    private readonly subscriptions: Subscription[],
  ) {}

  /** Connects and starts listening to the box's status. */
  static async open(
    box: FoundBox,
    onStatus: (status: BoxStatus) => void,
    onDisconnect: () => void,
  ): Promise<BoxSession> {
    manager().stopDeviceScan().catch(() => undefined); // fails open: see scanForBoxes()
    const device = await manager().connectToDevice(box.id, { requestMTU: MTU });
    await device.discoverAllServicesAndCharacteristics();
    const statusSubscription = device.monitorCharacteristicForService(SERVICE_UUID, STATUS_UUID, (error, characteristic) => {
      const status = !error && characteristic?.value ? decodeStatus(characteristic.value) : null;
      if (status) {
        onStatus(status);
      }
    });
    const disconnectSubscription = device.onDisconnected(() => onDisconnect());
    return new BoxSession(device, [statusSubscription, disconnectSubscription]);
  }

  /**
   * Sends the Wi-Fi details. The first time, Android shows its pairing popup and the user types
   * the code shown on the box; if that write fails while pairing, the user sends again.
   */
  async sendWifi(credentials: WifiCredentials): Promise<void> {
    await this.device.writeCharacteristicWithResponseForService(
      SERVICE_UUID, CREDENTIALS_UUID, encodeCredentials(credentials),
    );
  }

  async close(): Promise<void> {
    this.subscriptions.forEach((subscription) => subscription.remove());
    // Fails open: the box may already be gone (it turns Bluetooth off when you leave its PAIRING screen).
    await this.device.cancelConnection().catch(() => undefined);
  }
}

const PAIRING_ERRORS = [
  BleATTErrorCode.InsufficientAuthentication,
  BleATTErrorCode.InsufficientEncryption,
  BleATTErrorCode.InsufficientEncryptionKeySize,
];

/** A sentence for the screen. Never includes the password: errors only carry BLE details. */
export function describeError(error: unknown): string {
  if (error instanceof BleError) {
    if (error.attErrorCode !== null && PAIRING_ERRORS.includes(error.attErrorCode)) {
      return 'Pairing is needed: type the code shown on the box in the popup, then send again.';
    }
    return error.reason ?? error.message;
  }
  return error instanceof Error ? error.message : String(error);
}
