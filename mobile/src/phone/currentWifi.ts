// The name of the Wi-Fi network the phone is on, used to pre-select it in the box's list.
// Android only gives apps this name if the location permission is granted (and location is on).

import NetInfo, { NetInfoStateType } from '@react-native-community/netinfo';
import { PermissionsAndroid, Platform } from 'react-native';

/** The phone's Wi-Fi name, or null if it isn't on Wi-Fi or the user refused the permission. */
export async function getPhoneWifiName(): Promise<string | null> {
  if (Platform.OS === 'android') {
    const result = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION, {
      title: 'Find your Wi-Fi',
      message: 'Android only shares the name of your Wi-Fi network with the location permission. '
        + 'It is used to pre-select your network; your location is not used.',
      buttonPositive: 'OK',
    });
    if (result !== PermissionsAndroid.RESULTS.GRANTED) {
      return null;
    }
  }
  const state = await NetInfo.fetch();
  if (state.type !== NetInfoStateType.wifi || !state.details.ssid) {
    return null;
  }
  // Android reports "<unknown ssid>" when location is off, and some versions wrap the name in quotes.
  const ssid = state.details.ssid.replace(/^"(.*)"$/, '$1');
  return ssid === '<unknown ssid>' ? null : ssid;
}
