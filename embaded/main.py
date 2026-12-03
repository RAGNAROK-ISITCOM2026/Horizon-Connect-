# Ragnarok box: builds the menu, runs the actions and draws the mascot, using the uimenu library.
# PCs are controlled through the agent app running on each of them (agents.py, AGENTS menu): the
# header shows how many paired PCs are on, e.g. 3/4 AGENT. UPDATE is a placeholder for now.
# PAIRING sets up Wi-Fi from the phone app over Bluetooth.
# Without Wi-Fi, AGENTS, ADD AGENT and INFO are hidden and the agents' HTTP server is off; on Wi-Fi,
# PAIRING is hidden (RESET FACTORY erases the network, then PAIRING shows again).

import errno
import json
import os
from collections import namedtuple
from machine import Pin, SoftI2C, reset
from time import sleep_ms, ticks_ms, ticks_diff

import ssd1306
from uimenu import Display, Item, Knob, Lang, Menu, MessageScreen, ProgressScreen

import mascot
from add_agent_screen import AddAgentScreen
from agents import AgentHub
from agents_menu import AgentsMenu
from ble_setup import forget_phones
from buzzer import Buzzer
from http_api import HttpApi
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
UPDATE_MS = 3000
INFO_MS, RESET_MS = 15000, 1500
SERVER_RETRY_MS = 5000  # wait before reopening the agents' port after it failed to open

SETTINGS_FILE = 'settings.json'
DEFAULT_LANG = 'en'

# No accents: the 5x7 font only has A-Z.
TEXT = {
    'en': {
        'open_pc': 'OPEN PC', 'close_pc': 'CLOSE PC', 'settings': 'SETTINGS', 'update': 'UPDATE',
        'pairing': 'PAIRING', 'language': 'LANGUAGE', 'english': 'ENGLISH', 'french': 'FRANCAIS',
        'agent_word': 'AGENT', 'agents_menu': 'AGENTS', 'add_agent': 'ADD AGENT', 'no_agent': 'NO AGENT',
        'agent_wait': 'WAITING AGENT', 'agent_added': 'AGENT ADDED', 'agents_full': 'AGENTS FULL',
        'too_many_tries': 'TOO MANY TRIES', 'agent_removed': 'AGENT REMOVED',
        'closing': 'CLOSING PC', 'pc_status': 'STATUS', 'remove': 'REMOVE', 'remove_yes': 'YES REMOVE',
        'close_sent': 'CLOSE SENT', 'within_30s': 'WITHIN 30 S', 'wake_sent': 'WAKE SENT',
        'pc_off': 'PC OFF', 'idle': 'IDLE', 'updating': 'UPDATING', 'up_to_date': 'UP TO DATE',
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
        'agent_word': 'AGENT', 'agents_menu': 'AGENTS', 'add_agent': 'AJOUT AGENT', 'no_agent': 'AUCUN AGENT',
        'agent_wait': 'ATTENTE AGENT', 'agent_added': 'AGENT AJOUTE', 'agents_full': 'AGENTS PLEINS',
        'too_many_tries': 'TROP D ESSAIS', 'agent_removed': 'AGENT SUPPRIME',
        'closing': 'FERMETURE PC', 'pc_status': 'ETAT', 'remove': 'SUPPRIMER', 'remove_yes': 'OUI SUPPRIMER',
        'close_sent': 'ARRET ENVOYE', 'within_30s': 'SOUS 30 S', 'wake_sent': 'REVEIL ENVOYE',
        'pc_off': 'PC ETEINT', 'idle': 'INACTIF', 'updating': 'MISE A JOUR', 'up_to_date': 'A JOUR',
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
        self.overlay = None  # a ProgressScreen, MessageScreen, PairingScreen or AddAgentScreen
        self.last_input = -LOOK_MS
        self.should_beep = False
        self.hub = AgentHub()
        self.api = HttpApi(self.hub.handle)
        self._server_retry_at = 0
        self.agents_menu = AgentsMenu(self.hub, self)
        self.menu = Menu(self._build_menu(), lang)

    def _build_menu(self):
        languages = [
            Item('english', lambda: self.set_language('en'), is_checked=lambda: self.lang.code == 'en'),
            Item('french', lambda: self.set_language('fr'), is_checked=lambda: self.lang.code == 'fr'),
        ]
        settings = [
            Item('pairing', self.open_pairing, is_visible=lambda: not self.is_online()),
            Item('add_agent', self.open_add_agent, is_visible=self.is_online),
            Item('info', self.open_info, is_visible=self.is_online),
            Item('language', children=languages),
            Item('invert_knob', self.toggle_knob, is_checked=lambda: self.settings['is_knob_inverted']),
            Item('reset_factory', children=[Item('reset_yes', self.reset_factory)]),
        ]
        return [
            Item('agents_menu', children=self.agents_menu.items, is_visible=self.is_online),
            Item('settings', children=settings),
            Item('update', self.start_update),
        ]

    # ───────── Actions ─────────
    def show_message(self, keys, mood):
        self.show_lines([self.lang.t(k) for k in keys], mood)

    def show_lines(self, lines, mood):
        self.overlay = MessageScreen(lines, MESSAGE_MS, self.now, tag=mood)

    def announce(self, keys, mood):
        """A message with the double beep, for an action sent to a PC."""
        self.show_message(keys, mood)
        self.should_beep = True

    def is_any_pc_on(self):
        return self.hub.online_count() > 0

    def open_pairing(self):
        self.overlay = PairingScreen(self.wifi, self.lang)

    def open_add_agent(self):
        ip, _ = self.wifi.addresses()
        self.overlay = AddAgentScreen(self.hub, self.lang, ip)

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
        results = [delete_credentials(), forget_phones(), delete_settings(), self.hub.forget()]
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
        self.hub.now = now
        self._serve()
        self._handle_input()
        self._update_overlay()
        self._render()  # draw first, so the beep comes with the new mascot face
        if self.should_beep:
            self.should_beep = False
            self.buzzer.double_beep()

    def _serve(self):
        # The agents' server follows Wi-Fi: off while offline and during PAIRING (Wi-Fi is off then),
        # back by itself once Wi-Fi is.
        if not self.is_online():
            self.api.stop()
            return
        if not self.api.is_running and self.now >= self._server_retry_at:
            if not self.api.start():
                self._server_retry_at = self.now + SERVER_RETRY_MS
        self.api.poll()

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
        return mascot.AWAKE if self.is_any_pc_on() else mascot.SLEEP

    def _render(self):
        d = self.display
        d.clear()
        if getattr(self.overlay, 'is_full_width', False):
            self.overlay.draw(d, 0, OLED_W, self.now)
            d.show()
            return
        mascot.draw(d, self._mood(), self.now, self.is_any_pc_on())
        if self.overlay:
            self.overlay.draw(d, TEXT_X, TEXT_W, self.now)
        else:
            self._draw_header()
            self.menu.draw(d, TEXT_X, MENU_Y, TEXT_W)
        d.show()

    def _draw_header(self):
        # Inside a submenu the header shows its title; at the root, PCs on / PCs paired.
        d = self.display
        title = self.menu.title_key()
        if title:
            d.text(TEXT_X, 1, self.lang.t(title))
        else:
            d.text(TEXT_X, 1, '%d/%d %s' % (self.hub.online_count(), len(self.hub.agents), self.lang.t('agent_word')))
        if self.is_any_pc_on():
            d.fill_rect(122, 2, 5, 5)
        else:
            d.rect(122, 2, 5, 5)
        if not title:  # root only: submenu titles like RESET FACTORY reach x 114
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
