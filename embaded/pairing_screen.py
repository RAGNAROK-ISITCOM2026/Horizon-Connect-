# SETTINGS → PAIRING: scans Wi-Fi, listens on Bluetooth for the phone, then joins the network the
# phone sent. A knob press leaves.
#
# Wi-Fi and Bluetooth are never on at the same time. On the ESP32-WROOM-32 with this program
# running, turning one on while the other ran crashed the box ("WiFi Out of Memory", then a NimBLE
# assert that rebooted it), 2026-12-03; switching between them one at a time was tested on the
# board and works. So: scan (Wi-Fi) → Wi-Fi off → Bluetooth on → details received → Bluetooth off →
# Wi-Fi joins. If joining fails, Wi-Fi goes off and Bluetooth comes back (same code), so the phone
# can read why and try again.
#
# Same shape as uimenu's screens (draw, is_finished, on_done, is_dismissable, tag), plus
# handle_input(), update() and close(), which App calls when a screen has them.

import mascot
import wifi as wifi_status
from ble_setup import BleSetup
from wifi import save_credentials

_SCANNING, _LISTENING, _HANDING_OFF, _JOINING, _JOINED, _BROKEN = range(6)
_HANDOFF_MS = 600  # lets the last Bluetooth messages reach the phone before Bluetooth turns off
_MOODS = {wifi_status.CONNECTING: mascot.WORK, wifi_status.CONNECTED: mascot.HAPPY}


class PairingScreen:
    is_dismissable = False
    on_done = None

    def __init__(self, wifi, lang):
        self._wifi = wifi
        self._lang = lang
        self._ble = BleSetup()
        self._state = _SCANNING
        self._has_shown_scanning = False
        self._pending = None   # (ssid, password) being tried; saved only once it connects
        self._result = None    # last Wi-Fi status word, or None before the phone sent anything
        self._tried_ssid = ''
        self._handoff_at = 0
        self._ble_error = None  # why Bluetooth couldn't start, shown on the screen

    @property
    def tag(self):
        return _MOODS.get(self._result, mascot.LOOK)

    def handle_input(self, steps, is_pressed):
        """True when the screen should close."""
        return is_pressed

    def is_finished(self, now):
        return False

    def close(self):
        if self._state in (_LISTENING, _HANDING_OFF):
            self._ble.stop()
        if self._state != _JOINED:
            # Back to the saved network, as before PAIRING (Wi-Fi was off, or joining an unsaved one).
            self._wifi.connect_saved()

    def update(self, now):
        if self._state == _SCANNING:
            self._scan_then_listen()
        elif self._state == _LISTENING:
            self._take_request(now)
        elif self._state == _HANDING_OFF and now - self._handoff_at >= _HANDOFF_MS:
            self._ble.stop()
            self._wifi.connect(*self._pending)
            self._state = _JOINING
        elif self._state == _JOINING:
            self._follow_join()

    def _scan_then_listen(self):
        # The scan blocks for a few seconds, so the first frame only shows SCANNING; the scan runs
        # on the next one. Bluetooth starts after it, so the phone always reads the full list.
        if not self._has_shown_scanning:
            self._has_shown_scanning = True
            return
        networks = self._wifi.scan()
        self._wifi.radio_off()
        self._turn_bluetooth_on(lambda: self._ble.start(networks))

    def _turn_bluetooth_on(self, power_on):
        # Fails closed: without Bluetooth nothing can be received. The screen shows the error and the
        # knob still leaves; before this, an error here crashed the program and froze the screen.
        try:
            power_on()
        except OSError as error:
            print('pairing: Bluetooth could not start -', repr(error))
            # The ESP32's text is like "[Errno 12] ENOMEM" and the font has no brackets: show the number.
            reason = error.args[0] if error.args else '?'
            self._ble_error = self._lang.t('error') + ' ' + str(reason) if isinstance(reason, int) else str(reason)
            self._state = _BROKEN
            return
        self._state = _LISTENING

    def _take_request(self, now):
        credentials = self._ble.take_credentials()
        if not credentials:
            return
        self._pending = credentials
        self._tried_ssid = credentials[0]
        self._result = wifi_status.CONNECTING
        self._ble.set_status(wifi_status.CONNECTING)
        self._handoff_at = now
        self._state = _HANDING_OFF

    def _follow_join(self):
        status = self._wifi.status()
        if status == wifi_status.CONNECTING:
            return
        self._result = status
        if status == wifi_status.CONNECTED:
            save_credentials(*self._pending)
            self._pending = None
            self._state = _JOINED
            return
        # Failed: Wi-Fi off, Bluetooth back on with the reason, so the phone can see it and retry.
        self._pending = None
        self._wifi.radio_off()
        self._turn_bluetooth_on(lambda: self._ble.resume(status))

    def draw(self, display, x, w, now):
        if self._state == _BROKEN:
            display.text(x, 1, self._lang.t('bt_error'))
            display.text(x, 12, self._ble_error.upper()[:w // 6])  # the font has capitals only
            display.text(x, 23, self._lang.t('press_to_leave'))
            return
        if self._state == _SCANNING:
            display.text(x, 1, self._lang.t('pairing'))
            display.text(x, 12, self._lang.t('scanning'))
            return
        display.text(x, 1, self._ble.name)
        if self._result is None:
            display.text(x, 12, self._lang.t('code') + ' %06d' % self._ble.code)
        else:
            display.text(x, 12, self._tried_ssid.upper()[:w // 6])
        display.text(x, 23, self._lang.t(self._status_key()))

    def _status_key(self):
        if self._result is not None:
            return 'wifi_' + self._result
        return 'phone_paired' if self._ble.is_phone_trusted else 'phone_wait'
