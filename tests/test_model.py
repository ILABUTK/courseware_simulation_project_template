"""Verification: does the model do what we think it does?

Each test compares the simulation with something known to be true. When you
replace the model, replace these tests with checks for your system: theory
for a simplified case, a hand trace, extreme conditions, or data.
"""

from __future__ import annotations

import pytest

from simproject.model import Params, ServiceSystem, erlang_c_wait


def test_mean_wait_matches_erlang_c() -> None:
    params = Params(arrival_rate=0.9, service_rate=0.5, servers=2, horizon=200_000)
    results = ServiceSystem(params, seed=1).run()
    assert results["mean_wait"] == pytest.approx(erlang_c_wait(params), rel=0.1)


def test_same_seed_gives_same_run() -> None:
    assert ServiceSystem(seed=7).run() == ServiceSystem(seed=7).run()


def test_trace_does_not_change_results() -> None:
    model = ServiceSystem(seed=3)
    assert model.run(trace=True) == ServiceSystem(seed=3).run()
    assert model.trace is not None
    starts = sum(1 for e in model.trace.events if e["type"] == "start")
    assert len(model.trace.waits("service")) == starts


def test_extreme_condition_more_servers_never_wait_longer() -> None:
    slow = ServiceSystem(Params(servers=2, horizon=20_000), seed=5).run()["mean_wait"]
    fast = ServiceSystem(Params(servers=4, horizon=20_000), seed=5).run()["mean_wait"]
    assert fast < slow


def test_erlang_c_reduces_to_mm1() -> None:
    lam, mu = 0.8, 1.0
    params = Params(arrival_rate=lam, service_rate=mu, servers=1)
    # M/M/1: Wq = rho / (mu - lam)
    assert erlang_c_wait(params) == pytest.approx((lam / mu) / (mu - lam))


def test_unstable_system_has_infinite_theoretical_wait() -> None:
    assert erlang_c_wait(Params(arrival_rate=2.0, service_rate=0.5, servers=2)) == float("inf")
