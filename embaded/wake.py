# Wake-on-LAN: turns on a PC that is off, so OPEN PC works without the agent running.
# The PC must allow it (usually wired Ethernet plus a BIOS/UEFI setting).

import socket
from binascii import unhexlify

_BROADCAST = '255.255.255.255'  # the whole local network; no need to know the netmask
_PORT = 9


def send_magic_packet(mac):
    """Sends the wake-up packet for mac (12 hex characters). Returns False if it couldn't be sent."""
    packet = b'\xff' * 6 + unhexlify(mac) * 16
    sender = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        _allow_broadcast(sender)
        sender.sendto(packet, (_BROADCAST, _PORT))
    except OSError as error:
        # Fails closed: the screen says ERROR instead of claiming the PC was woken.
        print('wake: could not send -', error)
        return False
    finally:
        sender.close()
    return True


def _allow_broadcast(sender):
    # Fails open: some builds have no SO_BROADCAST constant, and their network stack sends
    # broadcasts without it; if it is really needed, sendto() fails and the caller is told.
    option = getattr(socket, 'SO_BROADCAST', None)
    if option is None:
        return
    try:
        sender.setsockopt(socket.SOL_SOCKET, option, 1)
    except OSError as error:
        print('wake: no SO_BROADCAST -', error)
