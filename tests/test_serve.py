"""The API launcher skips ports that are already in use."""

from __future__ import annotations

import socket

from simproject.serve import find_free_port, port_is_free


def test_a_port_in_use_is_skipped() -> None:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as busy:
        busy.bind(("127.0.0.1", 0))  # the system picks a free port
        busy.listen()
        taken = busy.getsockname()[1]
        assert not port_is_free(taken)
        assert find_free_port(first=taken, tries=20) != taken
