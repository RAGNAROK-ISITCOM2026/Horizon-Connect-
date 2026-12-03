# Wi-Fi: joins a network and keeps its name and password in wifi.json on the box's flash.
# The password is never printed or logged.

import errno
import json
import os

import network
from time import ticks_ms, ticks_diff

WIFI_FILE = 'wifi.json'
_CONNECT_TIMEOUT_MS = 20000

# These words are also the BLE status values the phone app reads (see ble_setup.py).
IDLE = 'idle'
CONNECTING = 'connecting'
CONNECTED = 'connected'
WRONG_PASSWORD = 'wrong_password'
NOT_FOUND = 'not_found'
FAILED = 'failed'

# The ESP32 often reports a wrong password as a handshake timeout instead of STAT_WRONG_PASSWORD.
_WRONG_PASSWORD_CODES = tuple(getattr(network, name) for name in ('STAT_WRONG_PASSWORD', 'STAT_HANDSHAKE_TIMEOUT')
                              if hasattr(network, name))
_NOT_FOUND_CODE = getattr(network, 'STAT_NO_AP_FOUND', None)


class Wifi:
    def __init__(self):
        self._wlan = network.WLAN(network.STA_IF)
        self._started_ms = 0
        self._has_start_failed = False
        self.ssid = None  # network being joined or joined; None when Wi-Fi is off

    def connect(self, ssid, password):
        """Starts joining; returns at once. Follow the result with status()."""
        self.ssid = ssid
        self._started_ms = ticks_ms()
        self._has_start_failed = False
        # Fails closed: if the radio can't start (on the ESP32 "WiFi Out of Memory" when Bluetooth
        # holds the memory Wi-Fi needs), nothing is joined or saved and status() reports FAILED,
        # so the box keeps running and the phone is told. The error never contains the password.
        try:
            self._wlan.active(True)
            if self._wlan.isconnected():
                self._wlan.disconnect()
            self._wlan.connect(ssid, password)
        except OSError as error:
            print('wifi: could not start joining -', error)
            self._has_start_failed = True

    def connect_saved(self):
        saved = load_credentials()
        if saved:
            self.connect(*saved)

    def status(self):
        if self.ssid is None:
            return IDLE
        if self._has_start_failed:
            return FAILED
        if self._wlan.isconnected():
            return CONNECTED
        code = self._wlan.status()
        if code in _WRONG_PASSWORD_CODES:
            return WRONG_PASSWORD
        if code == _NOT_FOUND_CODE:
            return NOT_FOUND
        if ticks_diff(ticks_ms(), self._started_ms) > _CONNECT_TIMEOUT_MS:
            return FAILED
        return CONNECTING

    def scan(self, limit=10):
        """Networks the box can see, strongest first: list of (name, signal in dBm, is_open).

        Blocks for about 2-4 s while the radio listens. Hidden networks are left out.
        Leaves the radio on; the pairing screen turns it off (radio_off) before Bluetooth starts.
        """
        self._wlan.active(True)
        # Fails open: if the radio is busy (e.g. still joining the saved network), the list is
        # empty and the phone can still type a network name by hand.
        try:
            results = self._wlan.scan()
        except OSError as error:
            print('wifi: scan failed -', error)
            results = []
        return _strongest_by_name(results)[:limit]

    def addresses(self):
        """(ip, mac) as text, e.g. ('192.168.1.23', '24:6F:28:11:A1:B2'). For the INFO screen."""
        try:
            ip = self._wlan.ipconfig('addr4')[0]
        except AttributeError:  # MicroPython before 1.23 only has ifconfig()
            ip = self._wlan.ifconfig()[0]
        mac = ':'.join('%02X' % byte for byte in self._wlan.config('mac'))
        return ip, mac

    def radio_off(self):
        """Turns the radio off; the saved network is kept (connect_saved() turns it back on)."""
        self.ssid = None
        if self._wlan.active():
            self._wlan.disconnect()
            self._wlan.active(False)

    def forget(self):
        """Deletes the saved network and turns Wi-Fi off. Returns False if the file couldn't be deleted."""
        self.radio_off()
        return delete_credentials()


def _strongest_by_name(scan_results):
    # A network with several access points shows up once per access point; keep the strongest.
    # scan() tuples are (ssid, bssid, channel, rssi, security, hidden); security 0 = open.
    best = {}
    for ssid_bytes, _, _, rssi, security, _ in scan_results:
        try:
            ssid = ssid_bytes.decode()
        except UnicodeError:
            continue
        if ssid and (ssid not in best or rssi > best[ssid][0]):
            best[ssid] = (rssi, security == 0)
    networks = [(ssid, rssi, is_open) for ssid, (rssi, is_open) in best.items()]
    networks.sort(key=lambda network: network[1], reverse=True)
    return networks


def load_credentials():
    # Fails open: no file (normal before the first pairing) or a damaged one means no Wi-Fi;
    # the box keeps working offline.
    try:
        with open(WIFI_FILE) as f:
            data = json.load(f)
    except OSError:
        return None
    except ValueError:
        print('wifi: saved network is damaged; pair again')
        return None
    if not isinstance(data, dict):
        return None
    ssid, password = data.get('ssid'), data.get('password')
    if not isinstance(ssid, str) or not isinstance(password, str):
        return None
    return ssid, password


def save_credentials(ssid, password):
    # Fails open: if the flash can't be written, Wi-Fi still works until the next reboot.
    try:
        with open(WIFI_FILE, 'w') as f:
            json.dump({'ssid': ssid, 'password': password}, f)
    except OSError as error:
        print('wifi: could not save the network -', error)


def delete_credentials():
    # Fails closed: if the file can't be deleted, report it, so the screen never says
    # "forgotten" while the password is still on the flash.
    try:
        os.remove(WIFI_FILE)
    except OSError as error:
        if error.args[0] != errno.ENOENT:
            print('wifi: could not delete the saved network -', error)
            return False
    return True
