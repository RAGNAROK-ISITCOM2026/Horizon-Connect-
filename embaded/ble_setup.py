# Bluetooth setup: lets a phone that paired with the on-screen code send the Wi-Fi name and password.
#
# Security: LE Secure pairing with MITM protection. The box shows a random 6-digit code and the
# phone's system popup asks for it. The phone pairs as soon as it connects, because reading the
# networks list needs an authenticated link; after that the link is trusted for this connection.
# The credentials characteristic only accepts writes over that link, and _receive() checks it again.
#
# Protocol (keep in step with mobile/src/ble/protocol.ts):
#   service      fb4fe225-8b70-4d44-aba8-6e8c5b95ea5c
#   credentials  f738913e-ebd2-424b-94b7-67f13dd51ad4  write (authenticated):
#                UTF-8 JSON {"ssid": "...", "password": "..."}, at most 160 bytes
#   status       a0aeeb55-470c-4690-91d2-3369d58fbbc8  read + notify: one ASCII word, see STATUS_WORDS
#   networks     22f7719a-c7fb-4299-b269-dd10d85d674b  read (authenticated): UTF-8 JSON [[name, rssi, is_open 0/1], ...],
#                strongest first, at most 180 bytes (weakest networks dropped to fit)

import json
import os
import struct

import bluetooth
from micropython import const

_IRQ_CENTRAL_CONNECT = const(1)
_IRQ_CENTRAL_DISCONNECT = const(2)
_IRQ_GATTS_WRITE = const(3)
_IRQ_ENCRYPTION_UPDATE = const(28)
_IRQ_PASSKEY_ACTION = const(31)
_PASSKEY_ACTION_DISPLAY = const(3)
_IO_CAPABILITY_DISPLAY_ONLY = const(0)

_FLAG_READ = const(0x0002)
_FLAG_WRITE = const(0x0008)
_FLAG_NOTIFY = const(0x0010)
_FLAG_READ_AUTHENTICATED = const(0x0400)
_FLAG_WRITE_AUTHENTICATED = const(0x2000)

_SERVICE_UUID = bluetooth.UUID('fb4fe225-8b70-4d44-aba8-6e8c5b95ea5c')
_CREDENTIALS_UUID = bluetooth.UUID('f738913e-ebd2-424b-94b7-67f13dd51ad4')
_STATUS_UUID = bluetooth.UUID('a0aeeb55-470c-4690-91d2-3369d58fbbc8')
_NETWORKS_UUID = bluetooth.UUID('22f7719a-c7fb-4299-b269-dd10d85d674b')
_SERVICE = (_SERVICE_UUID, (
    (_CREDENTIALS_UUID, _FLAG_WRITE | _FLAG_WRITE_AUTHENTICATED),
    (_STATUS_UUID, _FLAG_READ | _FLAG_NOTIFY),
    # Not secret, but authenticated on purpose: the phone's first read of it triggers the pairing popup,
    # so pairing happens when the user taps the box, before any Wi-Fi details are typed.
    (_NETWORKS_UUID, _FLAG_READ | _FLAG_READ_AUTHENTICATED),
))

_CREDENTIALS_MAX_BYTES = 160
# Fits one read at the MTU the phone asks for (185 - 3 bytes of header), so no long reads are needed.
_NETWORKS_MAX_BYTES = 180
_MTU = 185  # the phone asks for this so the credentials fit in one write
_ADV_INTERVAL_US = 250000

# Box side: waiting, paired, rejected, bad_request. Wi-Fi side: the words in wifi.py.
STATUS_WORDS = ('waiting', 'paired', 'rejected', 'bad_request',
                'connecting', 'connected', 'wrong_password', 'not_found', 'failed')


class BleSetup:
    def __init__(self):
        self._ble = bluetooth.BLE()
        self._conn = None
        self._credentials_handle = None
        self._status_handle = None
        self._networks_handle = None
        self._received = None  # (ssid, password) waiting for take_credentials()
        self.is_authenticated = False
        self.passkey = 0
        self.name = ''

    def start(self, networks):
        """networks: list of (name, rssi, is_open) from Wifi.scan(), offered to the phone."""
        ble = self._ble
        ble.active(True)
        ble.config(mtu=_MTU, bond=False, mitm=True, le_secure=True, io=_IO_CAPABILITY_DISPLAY_ONLY)
        mac = ble.config('mac')[1]
        self.name = 'RAGNAROK-%02X%02X' % (mac[-2], mac[-1])
        ble.config(gap_name=self.name)
        ble.irq(self._on_event)
        ((self._credentials_handle, self._status_handle, self._networks_handle),) = ble.gatts_register_services((_SERVICE,))
        ble.gatts_set_buffer(self._credentials_handle, _CREDENTIALS_MAX_BYTES)
        ble.gatts_set_buffer(self._networks_handle, _NETWORKS_MAX_BYTES)
        ble.gatts_write(self._networks_handle, encode_networks(networks))
        # A new code each time the screen opens; os.urandom uses the ESP32's hardware RNG.
        self.passkey = int.from_bytes(os.urandom(4), 'big') % 1000000
        self.set_status('waiting')
        self._advertise()

    def stop(self):
        if self._conn is not None:
            self._ble.gap_disconnect(self._conn)
        self._ble.gap_advertise(None)
        self._ble.active(False)
        self._conn = None
        self.is_authenticated = False
        self._received = None

    def take_credentials(self):
        """(ssid, password) sent by the phone since the last call, or None."""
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
            self.is_authenticated = False
        elif event == _IRQ_CENTRAL_DISCONNECT:
            self._conn = None
            self.is_authenticated = False
            self._advertise()  # let the phone try again
        elif event == _IRQ_ENCRYPTION_UPDATE:
            _, encrypted, authenticated, _, _ = data
            self.is_authenticated = bool(encrypted and authenticated)
            if self.is_authenticated:
                self.set_status('paired')
        elif event == _IRQ_PASSKEY_ACTION:
            conn, action, _ = data
            if action == _PASSKEY_ACTION_DISPLAY:
                self._ble.gap_passkey(conn, action, self.passkey)
        elif event == _IRQ_GATTS_WRITE:
            _, handle = data
            if handle == self._credentials_handle:
                self._receive(self._ble.gatts_read(handle))

    def _receive(self, raw):
        # Fails closed: a write over a link that isn't authenticated, or that doesn't parse, is dropped.
        if not self.is_authenticated:
            self.set_status('rejected')
            return
        credentials = parse_credentials(raw)
        if credentials is None:
            self.set_status('bad_request')
            return
        self._received = credentials


def parse_credentials(raw):
    """(ssid, password) from the phone's JSON, or None if it isn't a valid Wi-Fi network."""
    try:
        data = json.loads(raw.decode())
    except (ValueError, UnicodeError):
        return None
    if not isinstance(data, dict):
        return None
    ssid, password = data.get('ssid'), data.get('password')
    if not isinstance(ssid, str) or not isinstance(password, str):
        return None
    if not 1 <= len(ssid.encode()) <= 32:
        return None
    if password and not 8 <= len(password) <= 63:  # empty = open network; WPA2 needs 8-63
        return None
    return ssid, password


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
