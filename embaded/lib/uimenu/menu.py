# A scrolling menu tree: each item either runs an action or opens a submenu.
# Submenus get a "< BACK" row at the end, because the knob is the only input.

from .display import CHAR_W

ROW_H = 10
_SCROLL_MARK_W = 6  # space kept on the right for the up/down marks when the list scrolls


class Item:
    def __init__(self, key, action=None, children=None, is_checked=None):
        self.key = key                # text key, looked up in Lang
        self.action = action          # called with no arguments when the item is pressed
        self.children = children      # list of Item: pressing opens them as a submenu
        self.is_checked = is_checked  # function returning True to draw a '*' (e.g. current language)


class _Level:
    def __init__(self, items, parent):
        self.items = items
        self.parent = parent  # the Item that opened this level; None at the root
        self.sel = 0
        self.top = 0          # index of the first visible row


class Menu:
    def __init__(self, items, lang, rows=2):
        self._lang = lang
        self._rows = rows
        self._back = Item('back')
        self._levels = [_Level(items, None)]

    def _level(self):
        return self._levels[-1]

    def title_key(self):
        """Key of the open submenu's title, or None at the root."""
        parent = self._level().parent
        return parent.key if parent else None

    def turn(self, direction):
        """Moves the selection. Returns False if it was already at the end and couldn't move."""
        level = self._level()
        old_sel = level.sel
        level.sel = max(0, min(len(level.items) - 1, level.sel + direction))
        if level.sel < level.top:
            level.top = level.sel
        elif level.sel >= level.top + self._rows:
            level.top = level.sel - self._rows + 1
        return level.sel != old_sel

    def press(self):
        level = self._level()
        item = level.items[level.sel]
        if item is self._back:
            self._levels.pop()
        elif item.children:
            self._levels.append(_Level(item.children + [self._back], item))
        elif item.action:
            item.action()

    def draw(self, display, x, y, w):
        level = self._level()
        is_scrollable = len(level.items) > self._rows
        row_w = w - _SCROLL_MARK_W if is_scrollable else w
        for i, item in enumerate(level.items[level.top:level.top + self._rows]):
            self._draw_row(display, item, level.top + i == level.sel, (x, y + i * ROW_H, row_w))
        if is_scrollable:
            self._draw_scroll_marks(display, x + w - 5, y, level)

    def _draw_row(self, display, item, is_selected, row):
        x, y, w = row
        color = 0 if is_selected else 1
        if is_selected:
            display.fill_rect(x, y, w, ROW_H, 1)
        display.text(x + 2, y + 2, ('>' if is_selected else ' ') + self._lang.t(item.key), color)
        if item.is_checked and item.is_checked():
            display.text(x + w - CHAR_W - 1, y + 2, '*', color)

    def _draw_scroll_marks(self, display, x, y, level):
        if level.top > 0:
            _draw_triangle(display, x, y + 2, is_up=True)
        if level.top + self._rows < len(level.items):
            _draw_triangle(display, x, y + self._rows * ROW_H - 5, is_up=False)


def _draw_triangle(display, x, y, is_up):
    # 5 px wide, 3 px tall
    for row in range(3):
        width = 1 + 2 * (row if is_up else 2 - row)
        display.fill_rect(x + 2 - width // 2, y + row, width, 1)
