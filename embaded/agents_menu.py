# The AGENTS menu: one entry per paired PC, each with OPEN PC or CLOSE PC (only the one that
# applies), STATUS and REMOVE. Kept out of main.py, which holds the rest of the menu, to keep both
# files short.

from uimenu import Item

import mascot
from wake import send_magic_packet


class AgentsMenu:
    def __init__(self, hub, app):
        self._hub = hub
        self._app = app          # for show_message(), show_lines(), announce() and menu
        self._items = []
        self._built_for = None   # hub.changes when _items was built

    def items(self):
        """The AGENTS submenu; rebuilt only when a PC is added or removed."""
        if self._built_for != self._hub.changes:
            self._built_for = self._hub.changes
            agents = self._hub.agents
            # The PC's name is the item's key: Lang shows a key it doesn't know as itself, and names
            # are capitals while text keys are lowercase, so a name never picks up a translation.
            self._items = [Item(agent.name, children=self._agent_items(agent)) for agent in agents] or [Item('no_agent')]
        return self._items

    def _agent_items(self, agent):
        hub = self._hub
        return [
            Item('open_pc', lambda: self._open(agent), is_visible=lambda: not agent.is_online(hub.now)),
            Item('close_pc', lambda: self._close(agent),
                 is_visible=lambda: agent.is_online(hub.now) and not agent.is_closing()),
            Item('closing', is_visible=lambda: agent.is_online(hub.now) and agent.is_closing()),
            Item('pc_status', lambda: self._show_status(agent)),
            Item('remove', children=[Item('remove_yes', lambda: self._remove(agent))]),
        ]

    def _open(self, agent):
        if send_magic_packet(agent.mac):
            self._app.announce(['wake_sent'], mascot.HAPPY)
        else:
            self._app.show_message(['wake_sent', 'error'], mascot.LOOK)

    def _close(self, agent):
        self._hub.request_close(agent)
        self._app.announce(['close_sent', 'within_30s'], mascot.WORK)

    def _show_status(self, agent):
        if not agent.is_online(self._hub.now):
            self._app.show_lines([agent.name, self._app.lang.t('pc_off')], mascot.SLEEP)
            return
        self._app.show_lines(status_lines(agent.report, self._app.lang), mascot.LOOK)

    def _remove(self, agent):
        if not self._hub.remove(agent):
            self._app.show_message(['remove', 'error'], mascot.LOOK)
            return
        menu = self._app.menu
        menu.back()  # out of REMOVE
        menu.back()  # out of this PC, back to the AGENTS list
        self._app.show_message(['agent_removed'], mascot.LOOK)


def status_lines(report, lang):
    """Up to 3 lines of 15 characters: CPU, temperature, time since the last input."""
    cpu, temp, idle_s = report.get('cpu'), report.get('temp'), report.get('idle_s')
    lines = ['CPU ' + ('?' if cpu is None else '%d%%' % cpu),
             'TEMP ' + ('?' if temp is None else '%dC' % temp)]
    if idle_s is not None:
        minutes = idle_s // 60
        lines.append(lang.t('idle') + (' %d MIN' % minutes if minutes < 100 else ' %d H' % (minutes // 60)))
    return lines
