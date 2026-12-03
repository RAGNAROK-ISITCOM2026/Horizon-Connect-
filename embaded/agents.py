# PC agents: pairing, heartbeats and the actions sent back to each PC.
#
# Each PC runs the Ragnarok agent (a Tauri app). It pairs once with the box using the 8-character
# code shown by SETTINGS → ADD AGENT; then both keep the same 32-byte key and sign every message
# with it. Every 30 s the agent reports its state; the box's reply carries the action to do, if any.
# Plain HTTP on the local network: the signatures, not the transport, make messages trustworthy.
#
# Protocol (the agent mirrors this; keep both in step). Nonces, secrets and keys are hashed as raw
# bytes; they travel as lowercase hex.
#   Code       8 characters of CODE_ALPHABET, 5 bits each = 40 bits:
#              high 16 bits = the last two parts of the box's IPv4 (the agent takes the first two
#              from its own address), low 24 bits = a random one-time secret.
#              Shown as "XXXX XXXX"; spaces and dashes are ignored when typed.
#   POST /pair {"proof": HMAC(secret, "pair\n" + nonce), "nonce": 16 random bytes,
#               "name": text, "mac": "AA:BB:CC:DD:EE:FF", "os": text}
#              secret = the 24-bit secret as 3 bytes, big-endian.
#     200      {"id": 4 bytes, "nonce": 16 bytes, "key": 32 bytes, "proof": 32 bytes}
#              shared = HMAC(secret, agent nonce + box nonce)
#              key    = the 32-byte key XOR HMAC(shared, "wrap")
#              proof  = HMAC(shared, "box\n" + key as sent), so the agent knows it found the right box
#   POST /beat {"id", "seq", "on": bool, "cpu": 0-100|null, "temp": int|null, "idle_s": int|null,
#               "busy": bool, "closing": bool}     header X-Sig: HMAC(key, "beat\n" + body)
#              seq must grow with every beat; the agent uses its Unix time in ms, so it keeps
#              growing across restarts without being stored.
#     200      {"seq": the same seq, "action": "close"|null}   header X-Sig: HMAC(key, "reply\n" + body)
#   Errors     {"error": word}: 400 bad_request, 401 unknown_agent / bad_signature / old_seq,
#              403 not_pairing / wrong_code / too_many_tries, 404 not_found, 409 full, 500 save_failed.
#
# Known limit, accepted by the maintainer on 2026-12-03 (same as the phone pairing): someone on the
# same Wi-Fi who records the one pairing exchange can brute-force the 24-bit secret offline and learn
# that PC's key. Later fix if needed: an X25519 key exchange.

import errno
import json
import os
from binascii import hexlify, unhexlify
from hashlib import sha256

AGENTS_FILE = 'agents.json'
CODE_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'  # no 0/O or 1/I, easy to read off the screen
MAX_AGENTS = 8
ONLINE_MS = 90000          # 3 missed 30 s beats and the PC counts as off
_MAX_WRONG_CODES = 5       # per opening of ADD AGENT; reopening makes a new code
_NAME_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-. '  # what the box's font can draw
_NAME_MAX = 12             # fits a menu row with its '>' and the scroll marks
_KEY_BYTES = 32
_NONCE_BYTES = 16
_REPORT_RANGES = {'cpu': (0, 100), 'temp': (-40, 150), 'idle_s': (0, 10 ** 9)}
_REPORT_FLAGS = ('on', 'busy', 'closing')

# Pairing state, read by the ADD AGENT screen
WAITING, PAIRED, TOO_MANY_TRIES, FULL = 'waiting', 'paired', 'too_many_tries', 'full'


# ───────── Crypto and code (pure) ─────────
def hmac_sha256(key, message):
    # MicroPython has no hmac module; this is RFC 2104 over hashlib's SHA-256.
    if len(key) > 64:
        key = sha256(key).digest()
    key = key + bytes(64 - len(key))
    inner = sha256(bytes(b ^ 0x36 for b in key))
    inner.update(message)
    outer = sha256(bytes(b ^ 0x5C for b in key))
    outer.update(inner.digest())
    return outer.digest()


def is_same(a, b):
    """Compares two byte strings in a time that doesn't depend on where they differ."""
    if len(a) != len(b):
        return False
    difference = 0
    for x, y in zip(a, b):
        difference |= x ^ y
    return difference == 0


def make_code(ip, secret):
    """The 8-character code for this IP ('a.b.c.d') and 24-bit secret."""
    parts = [int(part) for part in ip.split('.')]
    value = (parts[2] << 32) | (parts[3] << 24) | secret
    return ''.join(CODE_ALPHABET[(value >> shift) & 31] for shift in range(35, -1, -5))


def read_code(code):
    """(host16, secret) from a typed code, or None if it isn't one. The reference for the agent's decoder."""
    code = code.upper().replace(' ', '').replace('-', '')
    if len(code) != 8 or any(c not in CODE_ALPHABET for c in code):
        return None
    value = 0
    for c in code:
        value = (value << 5) | CODE_ALPHABET.index(c)
    return value >> 24, value & 0xFFFFFF


def _hex(data):
    return hexlify(data).decode()


def _unhex(text, byte_count):
    """Bytes from text of exactly 2 * byte_count hex characters, or None."""
    if not isinstance(text, str) or len(text) != 2 * byte_count:
        return None
    try:
        return unhexlify(text)
    except ValueError:
        return None


def _is_int(value):
    return isinstance(value, int) and not isinstance(value, bool)


# ───────── Agents and their file ─────────
class Agent:
    def __init__(self, agent_id, name, mac, key):
        self.id = agent_id
        self.name = name
        self.mac = mac          # 12 hex characters, for Wake-on-LAN
        self.key = key          # 32 bytes shared with the PC
        self.last_seen = None   # box time (ms) of the last good beat; None since boot
        # In RAM only: after a reboot any seq is accepted again. A replayed beat only reports an old
        # state and fetches the pending action in a reply that only the real PC can verify.
        self.last_seq = 0
        self.report = {}        # last state the PC sent: cpu, temp, idle_s, on, busy, closing
        self.pending = None     # 'close' until the next beat delivers it

    def is_online(self, now):
        return self.last_seen is not None and now - self.last_seen < ONLINE_MS

    def is_closing(self):
        return self.pending == 'close' or self.report.get('closing') is True

    def to_json(self):
        return {'id': self.id, 'name': self.name, 'mac': self.mac, 'key': _hex(self.key)}


def _agent_from_json(data):
    """An Agent from one saved record, or None if the record is damaged."""
    if not isinstance(data, dict):
        return None
    key = _unhex(data.get('key'), _KEY_BYTES)
    agent_id, name, mac = data.get('id'), data.get('name'), data.get('mac')
    if key is None or _unhex(agent_id, 4) is None or _unhex(mac, 6) is None or clean_name(name) != name:
        return None
    return Agent(agent_id, name, mac, key)


def load_agents():
    # Fails open: no file (nothing paired yet) or a damaged one means no agents; the PCs pair again.
    try:
        with open(AGENTS_FILE) as f:
            records = json.load(f)
    except (OSError, ValueError) as error:
        print('agents: none loaded -', error)
        return []
    agents = [_agent_from_json(record) for record in records] if isinstance(records, list) else []
    return [agent for agent in agents if agent]


def save_agents(agents):
    """Returns False if the file couldn't be written."""
    try:
        with open(AGENTS_FILE, 'w') as f:
            json.dump([agent.to_json() for agent in agents], f)
    except OSError as error:
        print('agents: could not save -', error)
        return False
    return True


def forget_agents():
    """Deletes every agent and its key. Returns False if the file couldn't be deleted."""
    # Fails closed: never report the agents as forgotten while their keys are still on the flash.
    try:
        os.remove(AGENTS_FILE)
    except OSError as error:
        if error.args[0] != errno.ENOENT:
            print('agents: could not delete -', error)
            return False
    return True


def clean_name(name):
    """The PC name in what the box's font can draw, or None if nothing drawable is left."""
    if not isinstance(name, str):
        return None
    cleaned = ''.join(c for c in name.upper() if c in _NAME_CHARS).strip()[:_NAME_MAX]
    return cleaned or None


def _clean_mac(mac):
    if not isinstance(mac, str):
        return None
    compact = mac.replace(':', '').replace('-', '').lower()
    return compact if _unhex(compact, 6) is not None else None


def _clean_report(request):
    report = {key: request.get(key) is True for key in _REPORT_FLAGS}
    for key, (low, high) in _REPORT_RANGES.items():
        value = request.get(key)
        report[key] = value if _is_int(value) and low <= value <= high else None
    return report


def _parse_json_object(body):
    try:
        data = json.loads(body.decode())
    except (ValueError, UnicodeError):
        return None
    return data if isinstance(data, dict) else None


def _error(status, word):
    return status, json.dumps({'error': word}).encode(), None


# ───────── The hub: what the HTTP API and the menu talk to ─────────
class AgentHub:
    def __init__(self):
        self.agents = load_agents()
        self.changes = 0             # grows when the list changes, so the AGENTS menu is rebuilt
        self.now = 0                 # box time (ms), set by the app every frame
        self.pairing_state = WAITING
        self.paired_name = ''
        self._secret = None          # 24-bit secret while ADD AGENT is open, else None
        self._wrong_codes = 0

    def online_count(self):
        return sum(1 for agent in self.agents if agent.is_online(self.now))

    def open_pairing(self, ip):
        """Starts accepting /pair; returns the code to show."""
        # A new secret each time the screen opens; os.urandom uses the ESP32's hardware RNG.
        self._secret = int.from_bytes(os.urandom(3), 'big')
        self._wrong_codes = 0
        self.pairing_state = FULL if len(self.agents) >= MAX_AGENTS else WAITING
        return make_code(ip, self._secret)

    def close_pairing(self):
        self._secret = None
        self.pairing_state = WAITING

    def request_close(self, agent):
        agent.pending = 'close'

    def remove(self, agent):
        """Returns False if the change couldn't be saved; the agent stays then."""
        # Fails closed: a removed PC must not come back with a working key after a reboot.
        remaining = [other for other in self.agents if other is not agent]
        if not save_agents(remaining):
            return False
        self.agents = remaining
        self.changes += 1
        return True

    def forget(self):
        if not forget_agents():
            return False
        self.agents = []
        self.changes += 1
        return True

    def handle(self, path, body, signature):
        """(status, reply body, reply signature or None) for one request."""
        if path == '/pair':
            return self._pair(body)
        if path == '/beat':
            return self._beat(body, signature)
        return _error(404, 'not_found')

    def _pair(self, body):
        # Fails closed: anything but a valid proof of the code on the screen is refused.
        if self._secret is None:
            return _error(403, TOO_MANY_TRIES if self.pairing_state == TOO_MANY_TRIES else 'not_pairing')
        request = _parse_json_object(body) or {}
        proof, nonce = _unhex(request.get('proof'), 32), _unhex(request.get('nonce'), _NONCE_BYTES)
        name, mac = clean_name(request.get('name')), _clean_mac(request.get('mac'))
        if proof is None or nonce is None or name is None or mac is None:
            return _error(400, 'bad_request')
        if len(self.agents) >= MAX_AGENTS:
            return _error(409, FULL)
        secret = self._secret.to_bytes(3, 'big')
        if not is_same(proof, hmac_sha256(secret, b'pair\n' + nonce)):
            return self._count_wrong_code()
        return self._add_agent(secret, nonce, name, mac)

    def _count_wrong_code(self):
        self._wrong_codes += 1
        if self._wrong_codes < _MAX_WRONG_CODES:
            return _error(403, 'wrong_code')
        self._secret = None
        self.pairing_state = TOO_MANY_TRIES
        return _error(403, TOO_MANY_TRIES)

    def _add_agent(self, secret, agent_nonce, name, mac):
        box_nonce, key = os.urandom(_NONCE_BYTES), os.urandom(_KEY_BYTES)
        shared = hmac_sha256(secret, agent_nonce + box_nonce)
        sent_key = bytes(a ^ b for a, b in zip(key, hmac_sha256(shared, b'wrap')))
        agent = Agent(self._new_id(), name, mac, key)
        agents = self.agents + [agent]
        # Fails closed: if the key can't be stored, the PC isn't told it paired.
        if not save_agents(agents):
            return _error(500, 'save_failed')
        agent.last_seen = self.now
        self.agents = agents
        self.changes += 1
        self.pairing_state, self.paired_name, self._secret = PAIRED, name, None  # the code works once
        reply = {'id': agent.id, 'nonce': _hex(box_nonce), 'key': _hex(sent_key),
                 'proof': _hex(hmac_sha256(shared, b'box\n' + sent_key))}
        return 200, json.dumps(reply).encode(), None

    def _new_id(self):
        taken = [agent.id for agent in self.agents]
        while True:
            agent_id = _hex(os.urandom(4))
            if agent_id not in taken:
                return agent_id

    def _beat(self, body, signature):
        # Fails closed: an unknown PC, a bad signature or a replayed seq changes nothing.
        request = _parse_json_object(body)
        if request is None:
            return _error(400, 'bad_request')
        agent = next((a for a in self.agents if a.id == request.get('id')), None)
        if agent is None:
            return _error(401, 'unknown_agent')
        sig = _unhex(signature, 32)
        if sig is None or not is_same(sig, hmac_sha256(agent.key, b'beat\n' + body)):
            return _error(401, 'bad_signature')
        seq = request.get('seq')
        if not _is_int(seq) or seq <= agent.last_seq:
            return _error(401, 'old_seq')
        agent.last_seq, agent.last_seen, agent.report = seq, self.now, _clean_report(request)
        action, agent.pending = agent.pending, None
        reply = json.dumps({'seq': seq, 'action': action}).encode()
        return 200, reply, _hex(hmac_sha256(agent.key, b'reply\n' + reply))
