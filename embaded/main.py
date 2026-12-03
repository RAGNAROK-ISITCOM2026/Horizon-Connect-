# Ragnarok box: builds the menu, runs the actions and draws the mascot, using the uimenu library.
# The PC is not really switched yet: the PC link is not designed (RAGNAROK-CONTROLLER.md, section 9).
# UPDATE is a placeholder for now. PAIRING sets up Wi-Fi from the phone app over Bluetooth.
# Without Wi-Fi, OPEN/CLOSE PC and INFO are hidden; on Wi-Fi, PAIRING is hidden (RESET FACTORY
# erases the network, then PAIRING shows again). Only the PC action that applies is shown:
# OPEN PC while closed, CLOSE PC while on.

import errno
import json
import os
from collections import namedtuple
from machine import Pin, SoftI2C, reset
from time import sleep_ms, ticks_ms, ticks_diff

import ssd1306
from uimenu import Display, Item, Knob, Lang, Menu, MessageScreen, ProgressScreen

import mascot
from ble_setup import forget_phones
from buzzer import Buzzer
from pairing_screen import PairingScreen
import wifi as wifi_status
from wifi import Wifi, delete_credentials

# Pins (RAGNAROK-CONTROLLER.md, section 5)
OLED_SCL, OLED_SDA = 22, 21
OLED_W, OLED_H = 128, 32
KNOB_CLK, KNOB_DT, KNOB_SW = 32, 33, 25
BUZZER_PIN = 26
TURN_DIRECTION = 1  # set to -1 if turning right moves the selection the wrong way

TEXT_X = 36  # the mascot owns x 0-31 (MASCOT.md)
TEXT_W = OLED_W - TEXT_X
MENU_Y = 11  # under the header line
FRAME_MS = 20
MESSAGE_MS, LOOK_MS = 1800, 1500
OPEN_MS, CLOSE_MS, UPDATE_MS = 2600, 2000, 3000
INFO_MS, RESET_MS = 15000, 1500

SETTINGS_FILE = 'settings.json'
DEFAULT_LANG = 'en'

# No accents: the 5x7 font only has A-Z.
TEXT = {
    'en': {
        'open_pc': 'OPEN PC', 'close_pc': 'CLOSE PC', 'settings': 'SETTINGS', 'update': 'UPDATE',
        'pairing': 'PAIRING', 'language': 'LANGUAGE', 'english': 'ENGLISH', 'french': 'FRANCAIS',
        'agents': '4/4 AGENT', 'pc_closed': 'PC CLOSED', 'pc_is_on': 'PC IS ON',
        'opening': 'OPENING PC', 'closing': 'CLOSING PC', 'updating': 'UPDATING',
        'hello': 'HELLO!', 'good_night': 'GOOD NIGHT', 'up_to_date': 'UP TO DATE',
        'info': 'INFO', 'invert_knob': 'INVERT KNOB', 'reset_factory': 'RESET FACTORY',
        'reset_yes': 'YES ERASE ALL', 'resetting': 'RESETTING', 'error': 'ERROR',
        'code': 'CODE', 'phone_wait': 'WAITING PHONE', 'phone_paired': 'PHONE PAIRED', 'scanning': 'SCANNING WIFI',
        'bt_error': 'BLUETOOTH ERROR', 'press_to_leave': 'PRESS TO LEAVE',
        'wifi_connecting': 'CONNECTING', 'wifi_connected': 'WIFI OK', 'wifi_wrong_password': 'WRONG PASSWORD',
        'wifi_not_found': 'NO NETWORK', 'wifi_failed': 'WIFI FAILED',
    },
    'fr': {
        'open_pc': 'OUVRIR PC', 'close_pc': 'FERMER PC', 'settings': 'PARAMETRES', 'update': 'MISE A JOUR',
        'pairing': 'APPAIRAGE', 'language': 'LANGUE', 'english': 'ENGLISH', 'french': 'FRANCAIS',
        'agents': '4/4 AGENT', 'pc_closed': 'PC FERME', 'pc_is_on': 'PC ALLUME',
        'opening': 'OUVERTURE PC', 'closing': 'FERMETURE PC', 'updating': 'MISE A JOUR',
        'hello': 'BONJOUR!', 'good_night': 'BONNE NUIT', 'up_to_date': 'A JOUR',
        'info': 'INFOS', 'invert_knob': 'SENS INVERSE', 'reset_factory': 'REINIT USINE',
        'reset_yes': 'OUI EFFACER', 'resetting': 'REINIT', 'error': 'ERREUR',
        'code': 'CODE', 'phone_wait': 'ATTENTE TEL', 'phone_paired': 'TEL APPAIRE', 'scanning': 'RECHERCHE WIFI',
        'bt_error': 'ERREUR BT', 'press_to_leave': 'CLIC: SORTIR',
        'wifi_connecting': 'CONNEXION', 'wifi_connected': 'WIFI OK', 'wifi_wrong_password': 'MAUVAIS MDP',
        'wifi_not_found': 'RESEAU ABSENT', 'wifi_failed': 'ECHEC WIFI',
    },
}


def load_settings():
    """{'lang': code, 'is_knob_inverted': bool} from SETTINGS_FILE; defaults for anything missing."""
    settings = {'lang': DEFAULT_LANG, 'is_knob_inverted': False}
    # Fails open: no file yet (first boot) or a damaged file means the defaults; the box still works.
    try:
        with open(SETTINGS_FILE) as f:
            data = json.load(f)
    except (OSError, ValueError) as error:
        print('settings: using defaults -', error)
        return settings
    if isinstance(data, dict):
        if data.get('lang') in TEXT:
            settings['lang'] = data['lang']
        settings['is_knob_inverted'] = data.get('is_knob_inverted') is True
    return settings


def save_settings(settings):
    # Fails open: if the flash can't be written, the change still applies until the next reboot.
    try:
        with open(SETTINGS_FILE, 'w') as f:
            json.dump(settings, f)
    except OSError as error:
        print('settings: could not save -', error)


def delete_settings():
    """Returns False if the file couldn't be deleted."""
    # Fails closed: RESET FACTORY must not restart claiming a reset while settings are still stored.
    try:
        os.remove(SETTINGS_FILE)
    except OSError as error:
        if error.args[0] != errno.ENOENT:
            print('settings: could not delete -', error)
            return False
    return True


def knob_direction(is_inverted):
    return -TURN_DIRECTION if is_inverted else TURN_DIRECTION


# The box's hardware, grouped so App takes two arguments instead of five.
Devices = namedtuple('Devices', ('display', 'knob', 'buzzer', 'wifi'))


class App:
    def __init__(self, devices, lang, settings):
        self.display, self.knob, self.buzzer, self.wifi = devices
        self.lang = lang
        self.settings = settings  # what save_settings() writes: language and knob direction
        self.now = 0
        self.is_pc_on = False
        self.overlay = None  # a ProgressScreen, MessageScreen or PairingScreen shown over the menu
        self.last_input = -LOOK_MS
        self.should_beep = False
        self.menu = Menu(self._build_menu(), lang)

    def _build_menu(self):
        languages = [
            Item('english', lambda: self.set_language('en'), is_checked=lambda: self.lang.code == 'en'),
            Item('french', lambda: self.set_language('fr'), is_checked=lambda: self.lang.code == 'fr'),
        ]
        settings = [
            Item('pairing', self.open_pairing, is_visible=lambda: not self.is_online()),
            Item('info', self.open_info, is_visible=self.is_online),
            Item('language', children=languages),
            Item('invert_knob', self.toggle_knob, is_checked=lambda: self.settings['is_knob_inverted']),
            Item('reset_factory', children=[Item('reset_yes', self.reset_factory)]),
        ]
        return [
            Item('open_pc', lambda: self.switch_pc(True), is_visible=lambda: self.is_online() and not self.is_pc_on),
            Item('close_pc', lambda: self.switch_pc(False), is_visible=lambda: self.is_online() and self.is_pc_on),
            Item('settings', children=settings),
            Item('update', self.start_update),
        ]

    # ───────── Actions ─────────
    def show_message(self, keys, mood):
        self.overlay = MessageScreen([self.lang.t(k) for k in keys], MESSAGE_MS, self.now, tag=mood)

    def switch_pc(self, wants_on):
        # The menu only offers the action that applies, so wants_on is never the current state.
        title = self.lang.t('opening' if wants_on else 'closing')
        duration = OPEN_MS if wants_on else CLOSE_MS
        self.overlay = ProgressScreen(title, duration, self.now,
                                      on_done=lambda: self._pc_switched(wants_on), tag=mascot.WORK)

    def _pc_switched(self, is_on):
        self.is_pc_on = is_on
        self.should_beep = True
        if is_on:
            self.show_message(['pc_is_on', 'hello'], mascot.HAPPY)
        else:
            self.show_message(['pc_closed', 'good_night'], mascot.SLEEP)

    def open_pairing(self):
        self.overlay = PairingScreen(self.wifi, self.lang)

    def is_online(self):
        return self.wifi.status() == wifi_status.CONNECTED

    def open_info(self):
        ip, mac = self.wifi.addresses()
        lines = [(self.wifi.ssid or '').upper()[:OLED_W // 6], 'IP ' + ip, 'MAC ' + mac]
        self.overlay = MessageScreen(lines, INFO_MS, self.now, tag=mascot.LOOK)
        # Read by _render(): no mascot, so "MAC 24:6F:28:11:A1:B2" (126 px) fits the full width.
        self.overlay.is_full_width = True

    def reset_factory(self):
        # Fails closed: restarts only if every file was erased, so it never claims a reset that
        # didn't happen. A list, not and/or, so every erase is tried even after a failure.
        results = [delete_credentials(), forget_phones(), delete_settings()]
        if not all(results):
            self.show_message(['reset_factory', 'error'], mascot.LOOK)
            return
        self.overlay = ProgressScreen(self.lang.t('resetting'), RESET_MS, self.now, on_done=reset, tag=mascot.WORK)

    def set_language(self, code):
        self.lang.set(code)
        self.settings['lang'] = code
        save_settings(self.settings)

    def toggle_knob(self):
        is_inverted = not self.settings['is_knob_inverted']
        self.settings['is_knob_inverted'] = is_inverted
        self.knob.set_direction(knob_direction(is_inverted))
        save_settings(self.settings)

    def start_update(self):
        # Fake for now: shows progress, nothing is downloaded.
        self.overlay = ProgressScreen(self.lang.t('updating'), UPDATE_MS, self.now,
                                      on_done=lambda: self.show_message(['up_to_date'], mascot.HAPPY),
                                      tag=mascot.WORK)

    # ───────── Frame loop ─────────
    def tick(self, now):
        self.now = now
        self._handle_input()
        self._update_overlay()
        self._render()  # draw first, so the beep comes with the new mascot face
        if self.should_beep:
            self.should_beep = False
            self.buzzer.double_beep()

    def _handle_input(self):
        steps = self.knob.take_steps()
        is_pressed = self.knob.was_pressed()
        if not steps and not is_pressed:
            return
        self.last_input = self.now
        if is_pressed:
            self.buzzer.click()
        if self.overlay:
            self._send_input_to_overlay(steps, is_pressed)
            return
        # Silent at the top or bottom of the list, so the end can be felt.
        if steps and self.menu.turn(steps):
            self.buzzer.tick()
        if is_pressed:
            self.menu.press()

    def _send_input_to_overlay(self, steps, is_pressed):
        overlay = self.overlay
        if hasattr(overlay, 'handle_input'):
            should_close = overlay.handle_input(steps, is_pressed)
        else:
            should_close = overlay.is_dismissable
        if should_close:
            self._close_overlay()

    def _update_overlay(self):
        overlay = self.overlay
        if not overlay:
            return
        if hasattr(overlay, 'update'):
            overlay.update(self.now)
        if overlay.is_finished(self.now):
            self._close_overlay()
            if overlay.on_done:
                overlay.on_done()

    def _close_overlay(self):
        if hasattr(self.overlay, 'close'):
            self.overlay.close()  # the pairing screen turns Bluetooth off here
        self.overlay = None

    def _mood(self):
        if self.overlay:
            return self.overlay.tag
        if self.now - self.last_input < LOOK_MS:
            return mascot.LOOK
        return mascot.AWAKE if self.is_pc_on else mascot.SLEEP

    def _render(self):
        d = self.display
        d.clear()
        if getattr(self.overlay, 'is_full_width', False):
            self.overlay.draw(d, 0, OLED_W, self.now)
            d.show()
            return
        mascot.draw(d, self._mood(), self.now, self.is_pc_on)
        if self.overlay:
            self.overlay.draw(d, TEXT_X, TEXT_W, self.now)
        else:
            self._draw_header()
            self.menu.draw(d, TEXT_X, MENU_Y, TEXT_W)
        d.show()

    def _draw_header(self):
        # Inside a submenu the header shows its title; at the root, the agent count.
        # '4/4 AGENT' is a fixed placeholder until the agent feature is designed (maintainer, 2026-12-03).
        d = self.display
        key = self.menu.title_key() or 'agents'
        d.text(TEXT_X, 1, self.lang.t(key))
        if self.is_pc_on:
            d.fill_rect(122, 2, 5, 5)
        else:
            d.rect(122, 2, 5, 5)
        if not self.menu.title_key():  # root only: submenu titles like RESET FACTORY reach x 114
            self._draw_wifi_icon()
        d.dotted_hline(TEXT_X, 10, TEXT_W)

    def _draw_wifi_icon(self):
        # Three bars at x 111-118: solid = connected, blinking = connecting, a small x = no Wi-Fi.
        d = self.display
        status = self.wifi.status()
        if status == wifi_status.CONNECTED or (status == wifi_status.CONNECTING and (self.now // 500) % 2 == 0):
            for i, height in enumerate((2, 4, 6)):
                d.fill_rect(111 + 3 * i, 8 - height, 2, height)
        elif status != wifi_status.CONNECTING:
            for i in range(5):
                d.pixel(112 + i, 2 + i)
                d.pixel(116 - i, 2 + i)


def main():
    i2c = SoftI2C(scl=Pin(OLED_SCL), sda=Pin(OLED_SDA))
    display = Display(ssd1306.SSD1306_I2C(OLED_W, OLED_H, i2c))
    knob = Knob(KNOB_CLK, KNOB_DT, KNOB_SW, TURN_DIRECTION)
    wifi = Wifi()
    wifi.connect_saved()  # returns at once; the box works offline until it connects
    settings = load_settings()
    knob.set_direction(knob_direction(settings['is_knob_inverted']))
    app = App(Devices(display, knob, Buzzer(BUZZER_PIN), wifi), Lang(TEXT, settings['lang']), settings)
    # Own millisecond clock instead of raw ticks_ms(): ticks_ms() wraps after a few days,
    # and this box stays powered on the wall.
    now, last_tick = 0, ticks_ms()
    while True:
        tick = ticks_ms()
        now += ticks_diff(tick, last_tick)
        last_tick = tick
        app.tick(now)
        sleep_ms(FRAME_MS)


main()
