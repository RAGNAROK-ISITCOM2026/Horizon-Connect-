# The knob: an EC11 rotary encoder with push button (KY-040 board).
# Turns are counted by interrupts; the button is read by the app's frame loop through was_pressed().

from machine import Pin, disable_irq, enable_irq
from time import ticks_ms, ticks_diff

# Index = (previous AB << 2) | current AB  ->  -1, 0 or +1.
# A jump where both pins change at once is contact bounce, so it counts 0.
_QUAD_TABLE = (0, -1, 1, 0, 1, 0, 0, -1, -1, 0, 0, 1, 0, 1, -1, 0)
_DETENT_AB = 0b11  # with pull-ups, both pins read high when the knob rests on a click

# On the real box, turning the knob used to register as a press: SW glitches low while the
# encoder moves (cause not confirmed: noise on the shared GND, or the knob pushed a little).
# So a press only counts if SW stays low for _PRESS_POLLS reads in a row, and not while turning.
_PRESS_POLLS = 2
_TURN_QUIET_MS = 300


class Knob:
    def __init__(self, clk_pin, dt_pin, sw_pin, direction=1):
        # PULL_UP is harmless if the KY-040 has its own resistors, and needed for SW,
        # whose resistor is often missing on these boards.
        self._clk = Pin(clk_pin, Pin.IN, Pin.PULL_UP)
        self._dt = Pin(dt_pin, Pin.IN, Pin.PULL_UP)
        self._sw = Pin(sw_pin, Pin.IN, Pin.PULL_UP)
        self._direction = direction  # -1 flips it if turning right moves the selection up
        self._ab = _DETENT_AB
        self._count = 0           # quarter-steps since the last click
        self._pending_steps = 0   # whole clicks not yet taken by the app
        self._last_edge_ms = ticks_ms()
        self._low_polls = 0
        trigger = Pin.IRQ_RISING | Pin.IRQ_FALLING
        self._clk.irq(trigger=trigger, handler=self._on_change)
        self._dt.irq(trigger=trigger, handler=self._on_change)

    def _on_change(self, pin):
        # Counts a click only when the knob is back at rest after at least half a cycle in one
        # direction, so bounce and a half-turned knob don't move the menu.
        self._last_edge_ms = ticks_ms()
        ab = (self._clk.value() << 1) | self._dt.value()
        self._count += _QUAD_TABLE[(self._ab << 2) | ab]
        self._ab = ab
        if ab != _DETENT_AB:
            return
        if self._count >= 2:
            self._pending_steps += 1
        elif self._count <= -2:
            self._pending_steps -= 1
        self._count = 0

    def set_direction(self, direction):
        """1 or -1: flips which way a turn moves the selection, e.g. for an 'inverse scroll' setting."""
        self._direction = direction

    def take_steps(self):
        """Clicks turned since the last call: positive one way, negative the other."""
        irq_state = disable_irq()  # so a click arriving right now is not lost
        steps = self._pending_steps
        self._pending_steps = 0
        enable_irq(irq_state)
        return steps * self._direction

    def was_pressed(self):
        """True once per press. Call it once per frame."""
        if self._sw.value() == 1:
            self._low_polls = 0
            return False
        if ticks_diff(ticks_ms(), self._last_edge_ms) < _TURN_QUIET_MS:
            self._low_polls = 0
            return False
        self._low_polls += 1
        return self._low_polls == _PRESS_POLLS  # holding the button doesn't repeat
