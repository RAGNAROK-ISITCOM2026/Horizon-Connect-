# The Ragnarok mascot (MASCOT.md): a solid robot head in the left 32x32 pixels,
# with the face cut out in color 0.

SLEEP, AWAKE, LOOK, WORK, HAPPY = 'sleep', 'awake', 'look', 'work', 'happy'

_Z_GLYPH = ('1111', '0010', '0100', '1111')


def draw(display, mood, now, is_pc_on):
    y0 = 7 if mood == SLEEP else 7 + (now // 450) % 2  # head bob
    _draw_body(display, y0)
    _draw_antenna(display, y0, is_pc_on and (now // 600) % 2 == 0)
    _draw_eyes(display, y0, mood, now)
    _draw_mouth(display, y0, mood)
    if mood == SLEEP:
        _draw_zzz(display, now)


def _draw_body(d, y0):
    d.fill_rect(5, y0, 22, 22)
    d.fill_rect(4, y0 + 1, 24, 20)
    d.fill_rect(3, y0 + 2, 26, 18)


def _draw_antenna(d, y0, is_lit):
    d.fill_rect(15, y0 - 3, 2, 3)
    if is_lit:
        d.fill_rect(14, y0 - 6, 4, 3)
    else:
        d.rect(14, y0 - 6, 4, 3)


def _draw_caret(d, x, y):
    for dx, dy in ((0, 0), (1, -1), (2, -2), (3, -1), (4, 0)):
        d.pixel(x + dx, y + dy, 0)
        d.pixel(x + dx, y + dy + 1, 0)


def _draw_eyes(d, y0, mood, now):
    ey = y0 + 6
    if mood == SLEEP:
        d.fill_rect(8, ey + 3, 5, 1, 0)
        d.fill_rect(19, ey + 3, 5, 1, 0)
        return
    if mood == HAPPY:
        _draw_caret(d, 8, ey + 4)
        _draw_caret(d, 19, ey + 4)
        return
    look = 0
    if mood == LOOK:
        look = 2
    elif mood == WORK:
        look = 2 if (now // 250) % 2 else -1
    is_blinking = mood == AWAKE and now % 3600 < 130
    height, dy = (1, 3) if is_blinking else (6, 0)
    d.fill_rect(9 + look, ey + dy, 4, height, 0)
    d.fill_rect(19 + look, ey + dy, 4, height, 0)


def _draw_mouth(d, y0, mood):
    my = y0 + 15
    if mood == HAPPY:
        d.fill_rect(11, my - 1, 10, 1, 0)
        d.fill_rect(12, my, 8, 1, 0)
        d.fill_rect(13, my + 1, 6, 1, 0)
    elif mood == SLEEP:
        d.fill_rect(14, my, 4, 1, 0)
    elif mood == WORK:
        d.fill_rect(14, my - 1, 4, 3, 0)
    else:
        d.fill_rect(12, my, 8, 1, 0)
        d.pixel(11, my - 1, 0)
        d.pixel(20, my - 1, 0)


def _draw_zzz(d, now):
    count = (now // 500) % 4
    for x, y in ((19, 3), (24, 1), (28, 0))[:count]:
        for r, row in enumerate(_Z_GLYPH):
            for c, bit in enumerate(row):
                if bit == '1':
                    d.pixel(x + c, y + r)
