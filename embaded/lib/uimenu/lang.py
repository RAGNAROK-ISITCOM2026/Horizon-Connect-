# Translations: the app gives one table per language code; widgets look text up by key.

# Text the library itself draws. The app's tables can override these keys.
_LIBRARY_TEXT = {
    'en': {'back': '< BACK'},
    'fr': {'back': '< RETOUR'},
}
_FALLBACK = 'en'


class Lang:
    def __init__(self, tables, code):
        self._tables = {}
        for lang_code, table in tables.items():
            merged = dict(_LIBRARY_TEXT.get(lang_code, _LIBRARY_TEXT[_FALLBACK]))
            merged.update(table)
            self._tables[lang_code] = merged
        self.code = _FALLBACK
        self.set(code)

    def codes(self):
        return tuple(self._tables)

    def set(self, code):
        if code not in self._tables:
            raise ValueError('unknown language %r; known: %r' % (code, self.codes()))
        self.code = code

    def t(self, key):
        """The text for key in the current language.

        A missing key shows as the key itself, so a forgotten translation is visible on screen.
        """
        return self._tables[self.code].get(key, key)
