# Instructions for AI coding assistants

This repo is a student's discrete-event simulation study: a SimPy model built
on the `simdes` course package, a FastAPI backend and a React frontend. The
student is learning simulation; help them understand, not just finish.

## Environment

The course's standard environment is this repo's **dev container**
(`.devcontainer/`, VS Code "Reopen in Container" or GitHub Codespaces). It has
uv 0.12.24, Node 20, Docker, GitHub Copilot and Claude Code, and runs `uv sync` and `npm ci` when it is
created. Run every command below in the dev container's terminal. Do not tell
the student to install Python, uv or Node on their own computer; the course does
not support local installs. If a tool seems missing, the fix is
"Dev Containers: Rebuild Container", not a local install.

## Commands

All of these run inside the dev container.

- `uv run pytest` runs all Python tests. Run them after every change to the model.
- `uv run ruff check .` lints Python.
- `uv run serve` starts the API on port 8000, or the next free port (it prints which, and writes it to `.api-port`).
- `cd web && npm run dev` starts the web app (port 5173 or the next free one), proxying `/api` to the port in `.api-port`; `npm run build` checks types and builds it.
- `docker compose up --build` builds and runs the product (API plus built web app) on port 8000; `PORT=8010 docker compose up --build` uses port 8010. The product must start this way from a clean clone, so keep the `Dockerfile` working when you add dependencies (CI builds it).

## Course code and class work

- `course/` holds the course's lecture code, downloaded with `uv run get M04` (git ignores
  it). Treat it as read-only reference: do not edit it to make something pass. The one
  exception: the student types into the code-along starters (`*_start.py`) in class.
- `work/` holds the student's own in-class code and exercises (committed, not linted).
- Run course code from the repo root, e.g.
  `uv run python course/modules/M04_python_tools/code/<file>.py` and
  `uv run pytest course/modules/M04_python_tools/code`.

## Rules

- **Keep the model verifiable.** Every change to `src/simproject/model.py`
  needs a test in `tests/test_model.py` that compares the model with something
  known: theory for a simplified case, a hand trace, an extreme condition, or
  data. Never weaken or delete a test to make it pass; explain the failure instead.
- **Keep tracing.** The model records movements with `self._log(entity, type, station)`
  and declares stations with `self._trace_station(...)` (see `simdes.trace`).
  The web app animates those traces. Tracing must never draw random numbers.
- **Randomness:** use only the `rng` passed to `_build`; never `random` or a
  global NumPy generator. The same seed must give the same run.
- **Parameters** live in the `Params` dataclass, with units in the docstring.
  The API's `ParamsIn` mirrors it; change both together.
- **No commercial simulation software.** Build with Python, SimPy, simdes and React.
- Explain what you changed and why, in plain language, before the student commits.
- Never commit secrets (`.env`, API keys, tokens).
