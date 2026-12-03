# Ragnarok box: builds the menu, runs the actions and draws the mascot, using the uimenu library.
# The PC is not really switched yet: the PC link is not designed (RAGNAROK-CONTROLLER.md, section 9).
# UPDATE is a placeholder for now. PAIRING sets up Wi-Fi from the phone app over Bluetooth.

import json
from collections import namedtuple
from machine import Pin, SoftI2C
from time import sleep_ms, ticks_ms, ticks_diff

import ssd1306
from uimenu import Display, Item, Knob, Lang, Menu, MessageScreen, ProgressScreen

import mascot
from buzzer import Buzzer
from pairing_screen import PairingScreen
from wifi import Wifi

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

SETTINGS_FILE = 'settings.json'
DEFAULT_LANG = 'en'

# No accents: the 5x7 font only has A-Z.
TEXT = {
    'en': {
        'open_pc': 'OPEN PC', 'close_pc': 'CLOSE PC', 'settings': 'SETTINGS', 'update': 'UPDATE',
        'pairing': 'PAIRING', 'language': 'LANGUAGE', 'english': 'ENGLISH', 'french': 'FRANCAIS',
        'pc_on': 'PC ON', 'pc_closed': 'PC CLOSED', 'pc_is_on': 'PC IS ON',
        'opening': 'OPENING PC', 'closing': 'CLOSING PC', 'updating': 'UPDATING',
        'hello': 'HELLO!', 'good_night': 'GOOD NIGHT', 'up_to_date': 'UP TO DATE',
        'already_on': 'ALREADY ON', 'already_closed': 'ALREADY CLOSED',
        'forget_wifi': 'FORGET WIFI', 'wifi_forgotten': 'WIFI FORGOTTEN', 'error': 'ERROR',
        'code': 'CODE', 'phone_wait': 'WAITING PHONE', 'phone_paired': 'PHONE PAIRED', 'scanning': 'SCANNING WIFI',
        'wifi_connecting': 'CONNECTING', 'wifi_connected': 'WIFI OK', 'wifi_wrong_password': 'WRONG PASSWORD',
        'wifi_not_found': 'NO NETWORK', 'wifi_failed': 'WIFI FAILED',
    },
    'fr': {
        'open_pc': 'OUVRIR PC', 'close_pc': 'FERMER PC', 'settings': 'PARAMETRES', 'update': 'MISE A JOUR',
        'pairing': 'APPAIRAGE', 'language': 'LANGUE', 'english': 'ENGLISH', 'french': 'FRANCAIS',
        'pc_on': 'PC ALLUME', 'pc_closed': 'PC FERME', 'pc_is_on': 'PC ALLUME',
        'opening': 'OUVERTURE PC', 'closing': 'FERMETURE PC', 'updating': 'MISE A JOUR',
        'hello': 'BONJOUR!', 'good_night': 'BONNE NUIT', 'up_to_date': 'A JOUR',
        'already_on': 'DEJA ALLUME', 'already_closed': 'DEJA FERME',
        'forget_wifi': 'OUBLIER WIFI', 'wifi_forgotten': 'WIFI OUBLIE', 'error': 'ERREUR',
        'code': 'CODE', 'phone_wait': 'ATTENTE TEL', 'phone_paired': 'TEL APPAIRE', 'scanning': 'RECHERCHE WIFI',
        'wifi_connecting': 'CONNEXION', 'wifi_connected': 'WIFI OK', 'wifi_wrong_password': 'MAUVAIS MDP',
        'wifi_not_found': 'RESEAU ABSENT', 'wifi_failed': 'ECHEC WIFI',
    },
}


def load_language():
    # Fails open: no file yet (first boot) or a damaged file means English; the box still works.
    try:
        with open(SETTINGS_FILE) as f:
            data = json.load(f)
    except (OSError, ValueError) as error:
        print('settings: using', DEFAULT_LANG, '-', error)
        return DEFAULT_LANG
    code = data.get('lang') if isinstance(data, dict) else None
    return code if code in TEXT else DEFAULT_LANG


def save_language(code):
    # Fails open: if the flash can't be written, the language still changes until the next reboot.
    try:
        with open(SETTINGS_FILE, 'w') as f:
            json.dump({'lang': code}, f)
    except OSError as error:
        print('settings: could not save language', code, '-', error)


# The box's hardware, grouped so App takes two arguments instead of five.
Devices = namedtuple('Devices', ('display', 'knob', 'buzzer', 'wifi'))


class App:
    def __init__(self, devices, lang):
        self.display, self.knob, self.buzzer, self.wifi = devices
        self.lang = lang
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
            Item('pairing', self.open_pairing),
            Item('language', children=languages),
            Item('forget_wifi', self.forget_wifi),
        ]
        return [
            Item('open_pc', lambda: self.switch_pc(True)),
            Item('close_pc', lambda: self.switch_pc(False)),
            Item('settings', children=settings),
            Item('update', self.start_update),
        ]

    # ───────── Actions ─────────
    def show_message(self, keys, mood):
        self.overlay = MessageScreen([self.lang.t(k) for k in keys], MESSAGE_MS, self.now, tag=mood)

    def switch_pc(self, wants_on):
        if wants_on == self.is_pc_on:
            self.show_message(['already_on' if wants_on else 'already_closed'], mascot.LOOK)
            return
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

    def forget_wifi(self):
        if self.wifi.forget():
            self.show_message(['wifi_forgotten'], mascot.LOOK)
        else:
            self.show_message(['forget_wifi', 'error'], mascot.LOOK)

    def set_language(self, code):
        self.lang.set(code)
        save_language(code)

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
        mascot.draw(d, self._mood(), self.now, self.is_pc_on)
        if self.overlay:
            self.overlay.draw(d, TEXT_X, TEXT_W, self.now)
        else:
            self._draw_header()
            self.menu.draw(d, TEXT_X, MENU_Y, TEXT_W)
        d.show()

    def _draw_header(self):
        # Inside a submenu the header shows its title; at the root, the PC state.
        d = self.display
        key = self.menu.title_key() or ('pc_on' if self.is_pc_on else 'pc_closed')
        d.text(TEXT_X, 1, self.lang.t(key))
        if self.is_pc_on:
            d.fill_rect(122, 2, 5, 5)
        else:
            d.rect(122, 2, 5, 5)
        d.dotted_hline(TEXT_X, 10, TEXT_W)


def main():
    i2c = SoftI2C(scl=Pin(OLED_SCL), sda=Pin(OLED_SDA))
    display = Display(ssd1306.SSD1306_I2C(OLED_W, OLED_H, i2c))
    knob = Knob(KNOB_CLK, KNOB_DT, KNOB_SW, TURN_DIRECTION)
    wifi = Wifi()
    wifi.connect_saved()  # returns at once; the box works offline until it connects
    app = App(Devices(display, knob, Buzzer(BUZZER_PIN), wifi), Lang(TEXT, load_language()))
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
