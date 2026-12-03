# The screen: draws pixels, boxes and 5x7 text on an SSD1306 and sends the frame.

# 5x7 font from controller-3d-front.html, 6 px per character (5 + 1 gap).
# Not framebuf's built-in 8x8 font: at 8 px per letter the longer labels don't fit beside the mascot.
_FONT_ROWS = {
    'A': '01110 10001 10001 11111 10001 10001 10001', 'B': '11110 10001 10001 11110 10001 10001 11110',
    'C': '01110 10001 10000 10000 10000 10001 01110', 'D': '11110 10001 10001 10001 10001 10001 11110',
    'E': '11111 10000 10000 11110 10000 10000 11111', 'F': '11111 10000 10000 11110 10000 10000 10000',
    'G': '01110 10001 10000 10111 10001 10001 01111', 'H': '10001 10001 10001 11111 10001 10001 10001',
    'I': '01110 00100 00100 00100 00100 00100 01110', 'J': '00111 00010 00010 00010 00010 10010 01100',
    'K': '10001 10010 10100 11000 10100 10010 10001', 'L': '10000 10000 10000 10000 10000 10000 11111',
    'M': '10001 11011 10101 10101 10001 10001 10001', 'N': '10001 10001 11001 10101 10011 10001 10001',
    'O': '01110 10001 10001 10001 10001 10001 01110', 'P': '11110 10001 10001 11110 10000 10000 10000',
    'Q': '01110 10001 10001 10001 10101 10010 01101', 'R': '11110 10001 10001 11110 10100 10010 10001',
    'S': '01111 10000 10000 01110 00001 00001 11110', 'T': '11111 00100 00100 00100 00100 00100 00100',
    'U': '10001 10001 10001 10001 10001 10001 01110', 'V': '10001 10001 10001 10001 10001 01010 00100',
    'W': '10001 10001 10001 10101 10101 10101 01010', 'X': '10001 10001 01010 00100 01010 10001 10001',
    'Y': '10001 10001 01010 00100 00100 00100 00100', 'Z': '11111 00001 00010 00100 01000 10000 11111',
    '0': '01110 10001 10011 10101 11001 10001 01110', '1': '00100 01100 00100 00100 00100 00100 01110',
    '2': '01110 10001 00001 00010 00100 01000 11111', '3': '11111 00010 00100 00010 00001 10001 01110',
    '4': '00010 00110 01010 10010 11111 00010 00010', '5': '11111 10000 11110 00001 00001 10001 01110',
    '6': '00110 01000 10000 11110 10001 10001 01110', '7': '11111 00001 00010 00100 01000 01000 01000',
    '8': '01110 10001 10001 01110 10001 10001 01110', '9': '01110 10001 10001 01111 00001 00010 01100',
    ' ': '00000 00000 00000 00000 00000 00000 00000', '!': '00100 00100 00100 00100 00100 00000 00100',
    '?': '01110 10001 00001 00010 00100 00000 00100', '.': '00000 00000 00000 00000 00000 01100 01100',
    '/': '00001 00010 00010 00100 01000 01000 10000',
    '>': '01000 00100 00010 00001 00010 00100 01000', '<': '00010 00100 01000 10000 01000 00100 00010',
    '-': '00000 00000 00000 11111 00000 00000 00000', ':': '00000 01100 01100 00000 01100 01100 00000',
    '%': '11001 11010 00010 00100 01000 01011 10011', '*': '00000 00100 10101 01110 10101 00100 00000',
}
# Each glyph becomes the list of its lit (dx, dy) points, built once at import.
_FONT = {ch: [(c, r) for r, row in enumerate(rows.split()) for c, bit in enumerate(row) if bit == '1']
         for ch, rows in _FONT_ROWS.items()}

CHAR_W = 6
CHAR_H = 7


class Display:
    def __init__(self, oled):
        self._oled = oled
        # The old Adafruit ssd1306.py keeps its drawing surface in .framebuf and only wraps
        # fill/pixel/text; the current micropython-lib driver is itself the framebuffer.
        self._fb = getattr(oled, 'framebuf', oled)
        self.width = oled.width
        self.height = oled.height

    def clear(self):
        self._fb.fill(0)

    def pixel(self, x, y, color=1):
        self._fb.pixel(x, y, color)

    def fill_rect(self, x, y, w, h, color=1):
        self._fb.fill_rect(x, y, w, h, color)

    def rect(self, x, y, w, h, color=1):
        self._fb.rect(x, y, w, h, color)

    def dotted_hline(self, x, y, w, color=1):
        for i in range(x, x + w, 2):
            self._fb.pixel(i, y, color)

    def text(self, x, y, text, color=1):
        fb = self._fb
        for n, ch in enumerate(text):
            for dx, dy in _FONT.get(ch, _FONT['?']):
                fb.pixel(x + n * CHAR_W + dx, y + dy, color)

    def text_centered(self, x, y, w, text, color=1):
        self.text(x + (w - len(text) * CHAR_W + 1) // 2, y, text, color)

    def show(self):
        self._oled.show()
