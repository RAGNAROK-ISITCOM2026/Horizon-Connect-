# SETTINGS → ADD AGENT: shows the 8-character code to type into the PC agent, and waits for it.
# A knob press leaves; closing the screen makes the code stop working.
#
# Same shape as uimenu's screens (draw, is_finished, on_done, is_dismissable, tag), plus
# handle_input(), update() and close(), which App calls when a screen has them.

import mascot
from agents import FULL, PAIRED, TOO_MANY_TRIES

_DONE_MS = 2500  # how long "AGENT ADDED" stays before the screen closes itself
_STATUS_KEYS = {FULL: 'agents_full', TOO_MANY_TRIES: 'too_many_tries', PAIRED: 'agent_added'}


class AddAgentScreen:
    is_dismissable = False
    on_done = None

    def __init__(self, hub, lang, ip):
        self._hub = hub
        self._lang = lang
        code = hub.open_pairing(ip)
        self._code = code[:4] + ' ' + code[4:]
        self._paired_at = None

    @property
    def tag(self):
        return mascot.HAPPY if self._hub.pairing_state == PAIRED else mascot.LOOK

    def handle_input(self, steps, is_pressed):
        """True when the screen should close."""
        return is_pressed

    def update(self, now):
        if self._paired_at is None and self._hub.pairing_state == PAIRED:
            self._paired_at = now

    def is_finished(self, now):
        return self._paired_at is not None and now - self._paired_at >= _DONE_MS

    def close(self):
        self._hub.close_pairing()

    def draw(self, display, x, w, now):
        state = self._hub.pairing_state
        if state == PAIRED:
            display.text(x, 1, self._lang.t('agent_added'))
            display.text(x, 12, self._hub.paired_name)
            return
        display.text(x, 1, self._lang.t('add_agent'))
        display.text(x, 12, self._code)
        display.text(x, 23, self._lang.t(_STATUS_KEYS.get(state, 'agent_wait')))
