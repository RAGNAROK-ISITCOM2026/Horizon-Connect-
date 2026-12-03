# Ragnarok box: builds the menu, runs the actions and draws the mascot, using the uimenu library.
# The PC is not really switched yet: the PC link is not designed (RAGNAROK-CONTROLLER.md, section 9).
# UPDATE and PAIRING are placeholders for now.

import json
from machine import Pin, SoftI2C
from time import sleep_ms, ticks_ms, ticks_diff

import ssd1306
from uimenu import Display, Item, Knob, Lang, Menu, MessageScreen, ProgressScreen

import mascot
from buzzer import Buzzer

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
        'already_on': 'ALREADY ON', 'already_closed': 'ALREADY CLOSED', 'coming_soon': 'COMING SOON',
    },
    'fr': {
        'open_pc': 'OUVRIR PC', 'close_pc': 'FERMER PC', 'settings': 'PARAMETRES', 'update': 'MISE A JOUR',
        'pairing': 'APPAIRAGE', 'language': 'LANGUE', 'english': 'ENGLISH', 'french': 'FRANCAIS',
        'pc_on': 'PC ALLUME', 'pc_closed': 'PC FERME', 'pc_is_on': 'PC ALLUME',
        'opening': 'OUVERTURE PC', 'closing': 'FERMETURE PC', 'updating': 'MISE A JOUR',
        'hello': 'BONJOUR!', 'good_night': 'BONNE NUIT', 'up_to_date': 'A JOUR',
        'already_on': 'DEJA ALLUME', 'already_closed': 'DEJA FERME', 'coming_soon': 'BIENTOT',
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


class App:
    def __init__(self, display, knob, buzzer, lang):
        self.display = display
        self.knob = knob
        self.buzzer = buzzer
        self.lang = lang
        self.now = 0
        self.is_pc_on = False
        self.overlay = None  # a ProgressScreen or MessageScreen shown over the menu
        self.last_input = -LOOK_MS
        self.should_beep = False
        self.menu = Menu(self._build_menu(), lang)

    def _build_menu(self):
        languages = [
            Item('english', lambda: self.set_language('en'), is_checked=lambda: self.lang.code == 'en'),
            Item('french', lambda: self.set_language('fr'), is_checked=lambda: self.lang.code == 'fr'),
        ]
        settings = [Item('pairing', self.show_pairing), Item('language', children=languages)]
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

    def show_pairing(self):
        self.show_message(['pairing', 'coming_soon'], mascot.LOOK)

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
            if self.overlay.is_dismissable:
                self.overlay = None
            return
        # Silent at the top or bottom of the list, so the end can be felt.
        if steps and self.menu.turn(steps):
            self.buzzer.tick()
        if is_pressed:
            self.menu.press()

    def _update_overlay(self):
        overlay = self.overlay
        if overlay and overlay.is_finished(self.now):
            self.overlay = None
            if overlay.on_done:
                overlay.on_done()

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
    app = App(display, knob, Buzzer(BUZZER_PIN), Lang(TEXT, load_language()))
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
