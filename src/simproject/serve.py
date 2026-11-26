"""Start the API on a free port: ``uv run serve``.

Port 8000 is often taken (another project, another course). This command uses
the first free port from 8000 upward, prints the address, and writes the port
to ``.api-port`` so the web app's dev server (web/vite.config.ts) knows where
to send its requests. ``PORT=8050 uv run serve`` asks for an exact port.
"""

from __future__ import annotations

import os
import socket
import sys
from pathlib import Path

import uvicorn

HOST = "127.0.0.1"
FIRST_PORT = 8000
PROJECT = Path(__file__).resolve().parents[2]
PORT_FILE = PROJECT / ".api-port"


def port_is_free(port: int, host: str = HOST) -> bool:
    """True if nothing is listening on *port* and we can bind to it."""
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as probe:
        probe.settimeout(0.2)
        if probe.connect_ex((host, port)) == 0:  # something answered: taken
            return False
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
        try:
            sock.bind((host, port))
        except OSError:
            return False
    return True


def find_free_port(first: int = FIRST_PORT, tries: int = 100, host: str = HOST) -> int:
    """The first free port from *first* upward.

    Raises:
        RuntimeError: If none of the *tries* ports is free.
    """
    for port in range(first, first + tries):
        if port_is_free(port, host):
            return port
    raise RuntimeError(f"no free port between {first} and {first + tries - 1}")


def main() -> None:
    """Pick the port, record it, and run the API with auto-reload."""
    asked = os.environ.get("PORT")
    if asked:
        port = int(asked)
        if not port_is_free(port):
            sys.exit(f"Port {port} is in use. Choose another, or leave PORT unset to pick one.")
    else:
        port = find_free_port()
        if port != FIRST_PORT:
            print(f"Port {FIRST_PORT} is in use; using {port} instead.")
    PORT_FILE.write_text(str(port), encoding="utf-8")
    print(f"API:      http://localhost:{port}/api/health")
    print(f"API docs: http://localhost:{port}/docs")
    print(f"Web app:  cd web && npm run dev   (it reads the port from {PORT_FILE.name})")
    uvicorn.run(
        "simproject.api:app",
        host=HOST,
        port=port,
        reload=True,
        reload_dirs=[str(PROJECT / "src")],
    )


if __name__ == "__main__":
    main()
