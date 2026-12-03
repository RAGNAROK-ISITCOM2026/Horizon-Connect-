# Screens shown on top of the menu for a fixed time.
# Both have the same shape, so the app treats them alike:
#   is_finished(now), draw(display, x, w, now), on_done, is_dismissable, tag.
# `tag` is free for the app (Ragnarok stores the mascot's mood there).


class ProgressScreen:
    """A title, a progress bar and a percentage. Input can't cancel it."""

    is_dismissable = False

    def __init__(self, title, duration_ms, now, on_done=None, tag=None):
        self.title = title
        self.duration_ms = duration_ms
        self.start = now
        self.on_done = on_done  # called by the app, with no arguments, when the bar is full
        self.tag = tag

    def is_finished(self, now):
        return now - self.start >= self.duration_ms

    def draw(self, display, x, w, now):
        elapsed = min(now - self.start, self.duration_ms)
        display.text(x, 1, self.title)
        display.rect(x, 13, w - 2, 7)
        display.fill_rect(x + 2, 15, (w - 6) * elapsed // self.duration_ms, 3)
        display.text(x, 24, str(100 * elapsed // self.duration_ms) + '%')


class MessageScreen:
    """One to three centred lines. Any turn or press closes it early."""

    is_dismissable = True

    def __init__(self, lines, duration_ms, now, tag=None):
        self.lines = lines
        self.duration_ms = duration_ms
        self.start = now
        self.on_done = None
        self.tag = tag

    def is_finished(self, now):
        return now - self.start >= self.duration_ms

    def draw(self, display, x, w, now):
        top = {1: 12, 2: 6}.get(len(self.lines), 1)  # three lines fill the 32 px screen
        for i, line in enumerate(self.lines):
            display.text_centered(x, top + i * 11, w, line)
