"""REST API: the web app asks this server to run the model.

Run it with ``uv run serve`` (see serve.py): it uses port 8000, or the next
free port if 8000 is taken, and prints the address. Open <address>/docs for an
interactive page listing every endpoint.

When ``web/dist`` exists (after ``npm run build`` in web/), the same server
also serves the built web app at <address>/.
"""

from __future__ import annotations

import logging
import os
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from dataclasses import asdict
from pathlib import Path
from typing import Any

from fastapi import FastAPI, HTTPException
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field
from simdes.analysis.ci import confidence_interval

from simproject.model import Params, ServiceSystem, erlang_c_wait
from simproject.scenarios import SCENARIOS


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncIterator[None]:
    # In Docker the server listens on 8000 inside the container; APP_URL (set in
    # docker-compose.yml) is the address to open on your computer.
    url = os.environ.get("APP_URL")
    if url:
        logging.getLogger("uvicorn.error").info("Open the app at %s  (API docs: %s/docs)", url, url)
    yield


app = FastAPI(title="Simulation study API", version="0.1.0", lifespan=lifespan)


class ParamsIn(BaseModel):
    """Model inputs sent by the web app. Limits keep a run small enough to answer quickly."""

    arrival_rate: float = Field(0.9, gt=0, le=100)
    service_rate: float = Field(0.5, gt=0, le=100)
    servers: int = Field(2, ge=1, le=50)
    horizon: float = Field(480.0, gt=0, le=10_000)

    def to_params(self) -> Params:
        return Params(**self.model_dump())


class RunRequest(BaseModel):
    params: ParamsIn = ParamsIn()
    seed: int = 1


class ReplicationsRequest(BaseModel):
    params: ParamsIn = ParamsIn()
    replications: int = Field(20, ge=2, le=200)
    seed: int = 1


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/api/scenarios")
def scenarios() -> dict[str, dict[str, Any]]:
    """The named scenarios in scenarios.py."""
    return {name: asdict(p) for name, p in SCENARIOS.items()}


@app.post("/api/run")
def run(request: RunRequest) -> dict[str, Any]:
    """One run with a trace, for the animation."""
    model = ServiceSystem(request.params.to_params(), seed=request.seed)
    model.run(trace=True)
    if model.trace is None:  # pragma: no cover - run(trace=True) always records one
        raise HTTPException(500, "no trace recorded")
    trace = model.trace.to_dict()
    if len(trace["events"]) > 50_000:
        raise HTTPException(422, "run too long to animate; shorten the horizon")
    return {"results": trace["results"], "trace": trace}


@app.post("/api/replications")
def replications(request: ReplicationsRequest) -> dict[str, Any]:
    """Independent replications, with a 95% confidence interval for the mean wait."""
    params = request.params.to_params()
    model = ServiceSystem(params, seed=request.seed)
    table = model.run_replications(request.replications)
    mean, low, high = confidence_interval(table["mean_wait"].dropna())
    theory = erlang_c_wait(params)
    return {
        "replications": request.replications,
        "mean_wait": {"mean": mean, "low": low, "high": high},
        "theory_mean_wait": theory if theory != float("inf") else None,
        "runs": table.to_dict(orient="records"),
    }


_web = Path(__file__).resolve().parents[2] / "web" / "dist"
if _web.is_dir():
    app.mount("/", StaticFiles(directory=_web, html=True), name="web")
