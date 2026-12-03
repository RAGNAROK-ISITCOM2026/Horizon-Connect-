# A tiny HTTP server for the PC agents, checked once per frame so the screen and knob never wait.
#
# Runs only while the box is on Wi-Fi (App starts and stops it). One small request per check:
# agents send one beat every 30 s, so a queue never builds up. Only the parsing and the socket live
# here; what a request means is decided by AgentHub.handle() in agents.py.

import socket

PORT = 80
_MAX_REQUEST_BYTES = 1024    # a beat or a pairing request is about 250 bytes
_READ_TIMEOUT_S = 0.3        # the longest a slow client can hold up one frame
_BACKLOG = 2
_REASONS = {200: 'OK', 400: 'Bad Request', 401: 'Unauthorized', 403: 'Forbidden', 404: 'Not Found',
            405: 'Method Not Allowed', 409: 'Conflict', 500: 'Internal Server Error'}


class HttpApi:
    def __init__(self, handle):
        self._handle = handle   # handle(path, body, signature) -> (status, body, signature or None)
        self._server = None

    @property
    def is_running(self):
        return self._server is not None

    def start(self):
        """Starts listening; returns False if the port couldn't be opened (the caller retries later)."""
        server = socket.socket()
        try:
            _allow_quick_restart(server)
            server.bind(socket.getaddrinfo('0.0.0.0', PORT)[0][-1])
            server.listen(_BACKLOG)
            server.setblocking(False)
        except OSError as error:
            # Fails open: the box keeps working without agents; App tries again a few seconds later.
            print('http: could not start -', error)
            server.close()
            return False
        self._server = server
        return True

    def stop(self):
        if self._server:
            self._server.close()
            self._server = None

    def poll(self):
        """Answers one waiting request, if any. Never raises because of what a client sent."""
        if not self._server:
            return
        try:
            client, _ = self._server.accept()
        except OSError:
            return  # nobody waiting (EAGAIN)
        try:
            client.settimeout(_READ_TIMEOUT_S)
            self._answer(client)
        except OSError as error:
            # Fails open for the box: a client that hangs up or stalls loses its answer, nothing else.
            print('http: client dropped -', error)
        finally:
            client.close()

    def _answer(self, client):
        request = parse_request(_read_request(client))
        if request is None:
            client.sendall(build_response(400, b'{"error": "bad_request"}', None))
            return
        method, path, body, signature = request
        if method != 'POST':
            client.sendall(build_response(405, b'{"error": "method_not_allowed"}', None))
            return
        client.sendall(build_response(*self._handle(path, body, signature)))


def _allow_quick_restart(server):
    # Lets the port reopen at once after Wi-Fi comes back. Fails open: if this firmware refuses the
    # option (a test on the board raised EINVAL around here, 2026-12-03), a busy port just makes
    # start() fail and App retries.
    try:
        server.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    except (OSError, AttributeError) as error:
        print('http: no SO_REUSEADDR -', error)


def _read_request(client):
    """The raw request (head + body), or None if it is too large or the client stops sending."""
    data = b''
    while len(data) <= _MAX_REQUEST_BYTES:
        head_end = data.find(b'\r\n\r\n')
        if head_end >= 0:
            length = _content_length(data[:head_end])
            if length is None or head_end + 4 + length > _MAX_REQUEST_BYTES:
                return None
            if len(data) >= head_end + 4 + length:
                return data[:head_end + 4 + length]
        chunk = client.recv(512)
        if not chunk:
            return None
        data += chunk
    return None


def _content_length(head):
    for line in head.split(b'\r\n')[1:]:
        name, _, value = line.partition(b':')
        if name.strip().lower() == b'content-length':
            try:
                return int(value.strip())
            except ValueError:
                return None
    return 0


def parse_request(raw):
    """(method, path, body, X-Sig value or None) from a raw request, or None if it isn't valid HTTP."""
    if not raw:
        return None
    head, _, body = raw.partition(b'\r\n\r\n')
    lines = head.split(b'\r\n')
    words = lines[0].split(b' ')
    if len(words) != 3 or not words[2].startswith(b'HTTP/'):
        return None
    signature = None
    for line in lines[1:]:
        name, _, value = line.partition(b':')
        if name.strip().lower() == b'x-sig':
            signature = value.strip()
    try:
        return words[0].decode(), words[1].decode(), body, signature.decode() if signature else None
    except UnicodeError:
        return None


def build_response(status, body, signature):
    head = 'HTTP/1.0 %d %s\r\nContent-Type: application/json\r\nContent-Length: %d\r\nConnection: close\r\n' % (
        status, _REASONS.get(status, 'Error'), len(body))
    if signature:
        head += 'X-Sig: %s\r\n' % signature
    return head.encode() + b'\r\n' + body
