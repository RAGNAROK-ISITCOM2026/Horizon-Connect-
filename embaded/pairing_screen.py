# SETTINGS → PAIRING: scans Wi-Fi, turns Bluetooth on, shows the box name and the pairing code,
# then joins the Wi-Fi network the phone sends. A knob press leaves and turns Bluetooth off.
#
# Same shape as uimenu's screens (draw, is_finished, on_done, is_dismissable, tag), plus
# handle_input(), update() and close(), which App calls when a screen has them.

import mascot
import wifi as wifi_status
from ble_setup import BleSetup
from wifi import save_credentials

_FAILURES = (wifi_status.WRONG_PASSWORD, wifi_status.NOT_FOUND, wifi_status.FAILED)
_MOODS = {wifi_status.CONNECTING: mascot.WORK, wifi_status.CONNECTED: mascot.HAPPY}


class PairingScreen:
    is_dismissable = False
    on_done = None

    def __init__(self, wifi, lang):
        self._wifi = wifi
        self._lang = lang
        self._pending = None   # (ssid, password) being tried; saved only once it connects
        self._result = None    # last Wi-Fi status word, or None before the phone sent anything
        self._tried_ssid = ''  # kept for the screen: after a failure the box rejoins its old network
        self._ble = BleSetup()
        self._is_started = False         # Bluetooth on, after the Wi-Fi scan
        self._has_shown_scanning = False

    @property
    def tag(self):
        return _MOODS.get(self._result, mascot.LOOK)

    def handle_input(self, steps, is_pressed):
        """True when the screen should close."""
        return is_pressed

    def is_finished(self, now):
        return False

    def close(self):
        if self._is_started:
            self._ble.stop()

    def update(self, now):
        if not self._is_started:
            self._start()
            return
        credentials = self._ble.take_credentials()
        if credentials:
            self._pending = credentials
            self._tried_ssid = credentials[0]
            self._wifi.connect(*credentials)
        if self._pending is None:
            return
        status = self._wifi.status()
        if status == self._result:
            return
        self._result = status
        self._ble.set_status(status)
        if status == wifi_status.CONNECTED:
            save_credentials(*self._pending)
            self._pending = None
        elif status in _FAILURES:
            self._pending = None
            self._wifi.connect_saved()  # go back to the old network, if there was one

    def _start(self):
        # The scan blocks for a few seconds, so the first frame only shows SCANNING; the scan runs
        # on the next one. Bluetooth starts after it, so the phone always reads the full list.
        if not self._has_shown_scanning:
            self._has_shown_scanning = True
            return
        self._ble.start(self._wifi.scan())
        self._is_started = True

    def draw(self, display, x, w, now):
        if not self._is_started:
            display.text(x, 1, self._lang.t('pairing'))
            display.text(x, 12, self._lang.t('scanning'))
            return
        display.text(x, 1, self._ble.name)
        if self._result is None:
            display.text(x, 12, self._lang.t('code') + ' %06d' % self._ble.passkey)
        else:
            display.text(x, 12, self._tried_ssid.upper()[:w // 6])  # the font has capitals only
        display.text(x, 23, self._lang.t(self._status_key()))

    def _status_key(self):
        if self._result is not None:
            return 'wifi_' + self._result
        return 'phone_paired' if self._ble.is_authenticated else 'phone_wait'
