"""Named scenarios: the alternatives your study compares. Edit these for your system."""

from __future__ import annotations

from simproject.model import Params

SCENARIOS: dict[str, Params] = {
    "baseline": Params(),
    "busy day": Params(arrival_rate=0.95),
    "add a server": Params(arrival_rate=0.95, servers=3),
}
