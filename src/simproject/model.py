"""The simulation model.

The starter model is an M/M/c queue: customers arrive at random, wait for one
of c identical servers, are served, and leave. **Replace it with your system.**
Keep three things when you do:

1. Parameters live in a dataclass (``Params``), so the API and the web app can
   read and change them.
2. The model records its movements with ``self._log(...)`` so the web app can
   animate it (see ``simdes.trace``). Logging never changes the results.
3. Every model has a test that compares it with something you know is true
   (theory, a hand trace, or real data). See tests/test_model.py.
"""

from __future__ import annotations

import math
from dataclasses import asdict, dataclass
from typing import Any

import numpy as np
import simpy
from simdes.core.model import BaseModel


@dataclass
class Params:
    """Inputs of the model. Times are in minutes.

    Args:
        arrival_rate: Customers per minute (lambda).
        service_rate: Customers per minute that one server can serve (mu).
        servers: Number of servers (c).
        horizon: Length of one run, in minutes.
    """

    arrival_rate: float = 0.9
    service_rate: float = 0.5
    servers: int = 2
    horizon: float = 480.0


class ServiceSystem(BaseModel):
    """M/M/c queue: Poisson arrivals, exponential service, c servers, first come first served.

    Args:
        params: Model inputs.
        seed: Random seed. The same seed gives the same run.
    """

    time_unit = "min"

    def __init__(self, params: Params | None = None, seed: int | None = None) -> None:
        self.params = params or Params()
        super().__init__(sim_time=self.params.horizon, seed=seed)
        self._waits: list[float] = []
        self._times_in_system: list[float] = []

    def _trace_params(self) -> dict[str, Any]:
        return asdict(self.params)

    def _build(self, env: simpy.Environment, rng: np.random.Generator) -> None:
        self._waits = []
        self._times_in_system = []
        servers = simpy.Resource(env, capacity=self.params.servers)
        self._trace_station("service", "Service", capacity=self.params.servers)
        env.process(self._arrivals(env, rng, servers))

    def _arrivals(self, env: simpy.Environment, rng: np.random.Generator, servers: simpy.Resource):
        while True:
            yield env.timeout(rng.exponential(1.0 / self.params.arrival_rate))
            env.process(self._customer(env, rng, servers))

    def _customer(self, env: simpy.Environment, rng: np.random.Generator, servers: simpy.Resource):
        entity = self._new_entity()
        arrived = env.now
        self._log(entity, "arrive")
        self._log(entity, "queue", "service")
        with servers.request() as request:
            yield request
            self._log(entity, "start", "service")
            self._waits.append(env.now - arrived)
            yield env.timeout(rng.exponential(1.0 / self.params.service_rate))
            self._log(entity, "finish", "service")
        self._log(entity, "depart")
        self._times_in_system.append(env.now - arrived)

    def _collect(self) -> dict[str, Any]:
        def mean(values: list[float]) -> float:
            return float(np.mean(values)) if values else float("nan")

        return {
            "mean_wait": mean(self._waits),
            "mean_time_in_system": mean(self._times_in_system),
            "served": len(self._times_in_system),
            "utilization": self.params.arrival_rate
            / (self.params.servers * self.params.service_rate),
        }


def erlang_c_wait(params: Params) -> float:
    """Theoretical mean wait in queue Wq for an M/M/c queue (Erlang C).

    Returns ``inf`` when the system is unstable (utilization >= 1).
    """
    lam, mu, c = params.arrival_rate, params.service_rate, params.servers
    rho = lam / (c * mu)
    if rho >= 1:
        return math.inf
    a = lam / mu
    tail = a**c / (math.factorial(c) * (1 - rho))
    p_wait = tail / (sum(a**k / math.factorial(k) for k in range(c)) + tail)
    return p_wait / (c * mu - lam)
