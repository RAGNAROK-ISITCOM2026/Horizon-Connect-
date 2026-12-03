# Bluetooth setup: lets the phone send the Wi-Fi name and password to the box.
#
# Pairing is done by this app, not by Android (no system popup, no bonding). The first time, the
# phone sends the 6-digit code shown on the box with the Wi-Fi details. If it matches, the box
# remembers the phone's ID in PHONES_FILE and later accepts that phone without the code.
# FORGET WIFI erases PHONES_FILE (forget_phones).
#
# Known limit, accepted by the maintainer on 2026-12-03: the Bluetooth link is not encrypted, so a
# sniffer nearby can read the Wi-Fi password and the phone ID during setup. The box only listens
# while its PAIRING screen is open, and stops accepting codes after _MAX_WRONG_CODES wrong ones.
#
# Protocol (keep in step with mobile/src/ble/protocol.ts):
#   service      fb4fe225-8b70-4d44-aba8-6e8c5b95ea5c
#   credentials  f738913e-ebd2-424b-94b7-67f13dd51ad4  write: UTF-8 JSON, at most 180 bytes:
#                {"ssid": "...", "password": "...", "phone": 16 lowercase hex chars,
#                 "code": "123456" (only needed while the box doesn't know the phone)}
#   status       a0aeeb55-470c-4690-91d2-3369d58fbbc8  read + notify: one ASCII word, see STATUS_WORDS
#   networks     22f7719a-c7fb-4299-b269-dd10d85d674b  read: UTF-8 JSON [[name, rssi, is_open 0/1], ...],
#                strongest first, at most 180 bytes (weakest networks dropped to fit)

import errno
import json
import os
import struct

import bluetooth
from micropython import const

_IRQ_CENTRAL_CONNECT = const(1)
_IRQ_CENTRAL_DISCONNECT = const(2)
_IRQ_GATTS_WRITE = const(3)

_FLAG_READ = const(0x0002)
_FLAG_WRITE = const(0x0008)
_FLAG_NOTIFY = const(0x0010)

_SERVICE_UUID = bluetooth.UUID('fb4fe225-8b70-4d44-aba8-6e8c5b95ea5c')
_CREDENTIALS_UUID = bluetooth.UUID('f738913e-ebd2-424b-94b7-67f13dd51ad4')
_STATUS_UUID = bluetooth.UUID('a0aeeb55-470c-4690-91d2-3369d58fbbc8')
_NETWORKS_UUID = bluetooth.UUID('22f7719a-c7fb-4299-b269-dd10d85d674b')
# No "authenticated" flags: they make Android start its own pairing, which this app doesn't use.
_SERVICE = (_SERVICE_UUID, (
    (_CREDENTIALS_UUID, _FLAG_WRITE),
    (_STATUS_UUID, _FLAG_READ | _FLAG_NOTIFY),
    (_NETWORKS_UUID, _FLAG_READ),
))

# Both fit one transfer at the MTU the phone asks for (185 - 3 bytes of header).
_CREDENTIALS_MAX_BYTES = 180
_NETWORKS_MAX_BYTES = 180
_MTU = 185
_ADV_INTERVAL_US = 250000
_MAX_WRONG_CODES = 5  # per opening of the PAIRING screen; reopening it makes a new code
_MAX_PHONES = 8       # oldest remembered phone dropped first
_PHONE_ID_LENGTH = 16
PHONES_FILE = 'phones.json'
_OLD_KEYS_FILE = 'ble_keys.json'  # left on the flash by the earlier Android-pairing version

# Box side: waiting, paired, rejected (phone unknown, no code sent), wrong_code, too_many_tries,
# bad_request. Wi-Fi side: the words in wifi.py.
STATUS_WORDS = ('waiting', 'paired', 'rejected', 'wrong_code', 'too_many_tries', 'bad_request',
                'connecting', 'connected', 'wrong_password', 'not_found', 'failed')


class BleSetup:
    def __init__(self):
        self._ble = bluetooth.BLE()
        self._conn = None
        self._credentials_handle = None
        self._status_handle = None
        self._networks_handle = None
        self._received = None  # (ssid, password) waiting for take_credentials()
        self._networks = []
        self._phones = []
        self._wrong_codes = 0
        self.is_phone_trusted = False  # the connected phone is remembered or sent the right code
        self.code = 0
        self.name = ''

    def start(self, networks):
        """networks: list of (name, rssi, is_open) from Wifi.scan(), offered to the phone.

        Raises OSError if Bluetooth can't start; nothing is left half-started.
        """
        self._networks = networks
        self._phones = load_phones()
        self._wrong_codes = 0
        # A new code each time the screen opens; os.urandom uses the ESP32's hardware RNG.
        self.code = int.from_bytes(os.urandom(4), 'big') % 1000000
        self.resume('waiting')

    def resume(self, status_word):
        """Turns Bluetooth back on after stop(), same code and list, showing status_word to the phone.

        Raises OSError if Bluetooth can't start; nothing is left half-started.
        """
        try:
            self._power_on(status_word)
        except OSError:
            self._ble.active(False)
            raise

    def _power_on(self, status_word):
        ble = self._ble
        ble.active(True)
        ble.config(mtu=_MTU)
        mac = ble.config('mac')[1]
        self.name = 'RAGNAROK-%02X%02X' % (mac[-2], mac[-1])
        ble.config(gap_name=self.name)
        ble.irq(self._on_event)
        ((self._credentials_handle, self._status_handle, self._networks_handle),) = ble.gatts_register_services((_SERVICE,))
        ble.gatts_set_buffer(self._credentials_handle, _CREDENTIALS_MAX_BYTES)
        ble.gatts_set_buffer(self._networks_handle, _NETWORKS_MAX_BYTES)
        ble.gatts_write(self._networks_handle, encode_networks(self._networks))
        self.set_status(status_word)
        self._advertise()

    def stop(self):
        if self._conn is not None:
            self._ble.gap_disconnect(self._conn)
        self._ble.gap_advertise(None)
        self._ble.active(False)
        self._conn = None
        self.is_phone_trusted = False
        self._received = None

    def take_credentials(self):
        """(ssid, password) sent by a trusted phone since the last call, or None."""
        received, self._received = self._received, None
        return received

    def set_status(self, word):
        self._ble.gatts_write(self._status_handle, word.encode())
        if self._conn is None:
            return
        # Fails open: if the notify can't be sent, the phone can still read the status.
        try:
            self._ble.gatts_notify(self._conn, self._status_handle)
        except OSError as error:
            print('ble: status notify failed -', error)

    def _advertise(self):
        # The 128-bit service ID fills most of the 31-byte packet, so the name goes in the scan response.
        adv = _ad_field(0x01, b'\x06') + _ad_field(0x07, bytes(_SERVICE_UUID))
        self._ble.gap_advertise(_ADV_INTERVAL_US, adv_data=adv, resp_data=_ad_field(0x09, self.name.encode()))

    def _on_event(self, event, data):
        if event == _IRQ_CENTRAL_CONNECT:
            self._conn = data[0]
            self.is_phone_trusted = False
        elif event == _IRQ_CENTRAL_DISCONNECT:
            self._conn = None
            self.is_phone_trusted = False
            self._advertise()  # let the phone try again
        elif event == _IRQ_GATTS_WRITE:
            _, handle = data
            if handle == self._credentials_handle:
                self._receive(self._ble.gatts_read(handle))

    def _receive(self, raw):
        # Fails closed: details that don't parse, or that come from a phone that is neither
        # remembered nor sent the right code, are dropped and the phone is told why.
        request = parse_request(raw)
        if request is None:
            self.set_status('bad_request')
            return
        ssid, password, phone, code = request
        verdict = self._admit_phone(phone, code)
        if verdict != 'paired':
            self.set_status(verdict)
            return
        self.is_phone_trusted = True
        self.set_status('paired')
        self._received = (ssid, password)

    def _admit_phone(self, phone, code):
        """'paired' if the phone may send Wi-Fi details (remembering it on a right code), else why not."""
        if phone in self._phones:
            return 'paired'
        if code is None:
            return 'rejected'
        if self._wrong_codes >= _MAX_WRONG_CODES:
            return 'too_many_tries'
        if code != '%06d' % self.code:
            self._wrong_codes += 1
            return 'wrong_code'
        self._phones = (self._phones + [phone])[-_MAX_PHONES:]
        save_phones(self._phones)
        return 'paired'


def parse_request(raw):
    """(ssid, password, phone, code) from the phone's JSON, or None if it isn't valid. code may be None."""
    try:
        data = json.loads(raw.decode())
    except (ValueError, UnicodeError):
        return None
    if not isinstance(data, dict):
        return None
    ssid, password, phone, code = data.get('ssid'), data.get('password'), data.get('phone'), data.get('code')
    if not _is_valid_wifi(ssid, password) or not _is_phone_id(phone):
        return None
    if code is not None and not isinstance(code, str):
        return None
    return ssid, password, phone, code


def _is_valid_wifi(ssid, password):
    if not isinstance(ssid, str) or not isinstance(password, str):
        return False
    if not 1 <= len(ssid.encode()) <= 32:
        return False
    return not password or 8 <= len(password) <= 63  # empty = open network; WPA2 needs 8-63


def _is_phone_id(phone):
    return isinstance(phone, str) and len(phone) == _PHONE_ID_LENGTH and all(c in '0123456789abcdef' for c in phone)


def load_phones():
    """IDs of the phones that paired with the code before."""
    # Fails open: no file (nothing paired yet) or a damaged one means no remembered phone;
    # the phone is just asked for the code again.
    try:
        with open(PHONES_FILE) as f:
            phones = json.load(f)
    except (OSError, ValueError):
        return []
    return [phone for phone in phones if _is_phone_id(phone)] if isinstance(phones, list) else []


def save_phones(phones):
    # Fails open: the phone is accepted for this setup; it is only asked for the code again next time.
    try:
        with open(PHONES_FILE, 'w') as f:
            json.dump(phones, f)
    except OSError as error:
        print('ble: could not save remembered phones -', error)


def forget_phones():
    """Forgets every remembered phone. Returns False if a file couldn't be deleted."""
    # Fails closed: never report the phones as forgotten while their IDs are still on the flash.
    # Also removes the pairing keys an earlier version kept, so no old secret stays behind.
    is_forgotten = True
    for path in (PHONES_FILE, _OLD_KEYS_FILE):
        try:
            os.remove(path)
        except OSError as error:
            if error.args[0] != errno.ENOENT:
                print('ble: could not delete', path, '-', error)
                is_forgotten = False
    return is_forgotten


def encode_networks(networks):
    """The networks as compact JSON, dropping the weakest until it fits _NETWORKS_MAX_BYTES."""
    # Built by hand rather than json.dumps(separators=...), which older MicroPython builds lack.
    rows = ['[%s,%d,%d]' % (json.dumps(name), rssi, 1 if is_open else 0) for name, rssi, is_open in networks]
    while True:
        encoded = ('[' + ','.join(rows) + ']').encode()
        if len(encoded) <= _NETWORKS_MAX_BYTES:
            return encoded
        rows.pop()


def _ad_field(ad_type, value):
    return struct.pack('BB', len(value) + 1, ad_type) + value
