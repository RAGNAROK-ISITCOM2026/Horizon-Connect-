# Active buzzer wired straight to a GPIO (no transistor): 1 = sound, 0 = silent.

from machine import Pin
from time import sleep_ms

_BEEP_MS, _GAP_MS = 60, 80  # same double beep as beepBuzzer() in the 3D preview
_TICK_MS = 8  # very short click for each menu step; 3-5 is softer, 15 is louder
_CLICK_MS = 25  # knob press: longer than the step tick, so the two can be told apart


class Buzzer:
    def __init__(self, pin):
        self._pin = Pin(pin, Pin.OUT, value=0)

    def double_beep(self):
        # Blocking on purpose: 200 ms is short, the frame loop is too coarse for 60 ms beeps,
        # and knob turns made meanwhile are still counted by the Knob's interrupts.
        for i in range(2):
            self._pin.value(1)
            sleep_ms(_BEEP_MS)
            self._pin.value(0)
            if i == 0:
                sleep_ms(_GAP_MS)

    def tick(self):
        # Blocking, but only a few ms: the screen doesn't notice.
        self._pin.value(1)
        sleep_ms(_TICK_MS)
        self._pin.value(0)

    def click(self):
        self._pin.value(1)
        sleep_ms(_CLICK_MS)
        self._pin.value(0)
