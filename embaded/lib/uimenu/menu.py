# A scrolling menu tree: each item either runs an action or opens a submenu.
# Submenus get a "< BACK" row at the end, because the knob is the only input.
# Items can hide themselves (is_visible); the selection always stays on a shown item.
# A submenu's children can be a function returning the items, for lists that change while the
# box runs (e.g. the paired PCs); it is called each time the level is shown.

from .display import CHAR_W

ROW_H = 10
_SCROLL_MARK_W = 6  # space kept on the right for the up/down marks when the list scrolls


class Item:
    # 5 parameters (limit 4): a plain record whose options are all optional keywords.
    def __init__(self, key, action=None, children=None, is_checked=None, is_visible=None):
        self.key = key                # text key, looked up in Lang
        self.action = action          # called with no arguments when the item is pressed
        self.children = children      # list of Item, or a function returning one: pressing opens a submenu
        self.is_checked = is_checked  # function returning True to draw a '*' (e.g. current language)
        self.is_visible = is_visible  # function returning False to hide the item; None = always shown

    def is_shown(self):
        return self.is_visible is None or self.is_visible()


class _Level:
    def __init__(self, source, parent, back):
        self.source = source  # list of Item, or a function returning one
        self.parent = parent  # the Item that opened this level; None at the root
        self.back = back      # the BACK row added at the end; None at the root
        self.sel = 0
        self.top = 0          # index of the first visible row

    def items(self):
        items = self.source() if callable(self.source) else self.source
        return items + [self.back] if self.back else items


class Menu:
    def __init__(self, items, lang, rows=2):
        self._lang = lang
        self._rows = rows
        self._back = Item('back')
        self._levels = [_Level(items, None, None)]

    def _level(self):
        return self._levels[-1]

    def title_key(self):
        """Key of the open submenu's title, or None at the root."""
        parent = self._level().parent
        return parent.key if parent else None

    def back(self):
        """Leaves the open submenu, as its BACK row does. Does nothing at the root."""
        if len(self._levels) > 1:
            self._levels.pop()

    def _shown(self):
        """The open level and its items shown right now, with the selection kept inside them."""
        level = self._level()
        items = [item for item in level.items() if item.is_shown()]
        level.sel = max(0, min(level.sel, len(items) - 1))
        level.top = max(0, min(level.top, level.sel, len(items) - self._rows))
        level.top = max(level.top, level.sel - self._rows + 1)
        return level, items

    def turn(self, direction):
        """Moves the selection. Returns False if it was already at the end and couldn't move."""
        level, items = self._shown()
        old_sel = level.sel
        level.sel = max(0, min(len(items) - 1, level.sel + direction))
        if level.sel < level.top:
            level.top = level.sel
        elif level.sel >= level.top + self._rows:
            level.top = level.sel - self._rows + 1
        return level.sel != old_sel

    def press(self):
        level, items = self._shown()
        item = items[level.sel]
        if item is self._back:
            self._levels.pop()
        elif item.children:
            self._levels.append(_Level(item.children, item, self._back))
        elif item.action:
            item.action()

    def draw(self, display, x, y, w):
        level, items = self._shown()
        is_scrollable = len(items) > self._rows
        row_w = w - _SCROLL_MARK_W if is_scrollable else w
        for i, item in enumerate(items[level.top:level.top + self._rows]):
            self._draw_row(display, item, level.top + i == level.sel, (x, y + i * ROW_H, row_w))
        if is_scrollable:
            self._draw_scroll_marks(display, (x + w - 5, y), level, len(items))

    def _draw_row(self, display, item, is_selected, row):
        x, y, w = row
        color = 0 if is_selected else 1
        if is_selected:
            display.fill_rect(x, y, w, ROW_H, 1)
        display.text(x + 2, y + 2, ('>' if is_selected else ' ') + self._lang.t(item.key), color)
        if item.is_checked and item.is_checked():
            display.text(x + w - CHAR_W - 1, y + 2, '*', color)

    def _draw_scroll_marks(self, display, position, level, item_count):
        x, y = position
        if level.top > 0:
            _draw_triangle(display, x, y + 2, is_up=True)
        if level.top + self._rows < item_count:
            _draw_triangle(display, x, y + self._rows * ROW_H - 5, is_up=False)


def _draw_triangle(display, x, y, is_up):
    # 5 px wide, 3 px tall
    for row in range(3):
        width = 1 + 2 * (row if is_up else 2 - row)
        display.fill_rect(x + 2 - width // 2, y + row, width, 1)
