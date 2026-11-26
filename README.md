# Simulation study starter

A complete, working simulation project to start from: a model, tests, a REST
API, a web app that animates the model, Docker, and CI. The starter model is a
simple queue (M/M/c). Your job is to replace it with your own system and tell
its story.

```
src/simproject/model.py      the simulation model (start here)
src/simproject/scenarios.py  the alternatives you compare
src/simproject/api.py        REST API the web app calls (FastAPI)
tests/                       verification: model vs. theory, API checks
web/                         React app: animation, charts, controls
docs/study.md                your study, stage by stage
PROMPTS.md                   log of the AI prompts you used
AGENTS.md                    instructions your AI assistant reads
```

## Start your project

1. On this repo's GitHub page, click **Use this template → Create a new repository**.
   Name it for your system (e.g. `clinic-flow-study`), choose **Private**, and create it.
2. Clone **your new repo** (not this one) and open it in VS Code.
3. Follow "Run it" below, then "Make it yours".

## Run it

You need [uv](https://docs.astral.sh/uv/) and [Node.js 20+](https://nodejs.org/).
On Windows or Mac, if setup gives you trouble, use Docker instead (below).

```bash
uv sync                                         # Python environment, once
uv run pytest                                   # run the tests
uv run serve                                    # start the API; it prints its address
```

`uv run serve` uses port 8000, or the next free port if something else already
uses 8000, and prints which one. `PORT=8050 uv run serve` asks for an exact port.

In a second terminal, once the API is running:

```bash
cd web
npm install                                     # once
npm run dev                                     # web app; it prints its address (usually http://localhost:5173)
```

The web app sends its requests to the API, so keep both running. It finds the
API's port in `.api-port`, written by `uv run serve`; if you restart the API on
a different port, restart `npm run dev` too.

## Run it with Docker

The same commands on every computer, Windows or Mac:

```bash
docker compose up --build                       # app at http://localhost:8000
```

If port 8000 is already in use on your computer, pick another one:

```bash
PORT=8010 docker compose up --build             # macOS / Linux / Git Bash: app at http://localhost:8010
$env:PORT=8010; docker compose up --build       # Windows PowerShell
```

The log line `Uvicorn running on http://0.0.0.0:8000` is the port *inside*
the container; open the address in the line `Open the app at ...` instead.

**Working on a remote machine** (VS Code Remote-SSH, a lab server)? The
browser runs on your own computer, so `localhost` there is not the server.
In VS Code, open the **Ports** panel, choose **Forward a Port**, and enter the
port (8000, or your `PORT`). Codespaces forwards ports for you.

Or open the folder in VS Code and choose **Reopen in Container**
(`.devcontainer/`): you get uv, Node and the extensions, already set up.
GitHub Codespaces uses the same container in the browser.

## How the pieces fit

```
web/ (React)  --POST /api/run-->  api.py (FastAPI)  -->  model.py (SimPy + simdes)
      <--- results + trace ----                      <--  run(trace=True)
```

`run(trace=True)` records every arrival, wait, service and departure. The web
app replays that trace, so the animation shows exactly what the model did. It
is not a separate drawing.

## Make it yours

Work in stages, and commit after each one (see `docs/study.md`):

1. **Think**: describe the system, the question, and the conceptual model.
2. **Code**: change `Params` and `ServiceSystem` in `model.py` for your
   system. Keep the `self._log(...)` calls so the animation still works.
   Stations you declare with `self._trace_station(...)` appear in the web app.
3. **Verify**: replace the tests in `tests/test_model.py` with checks for your
   system. CI runs them on every push.
4. **Experiment**: edit `scenarios.py`; use `/api/replications` for
   confidence intervals.
5. **Communicate**: adapt the web app, and write up the results.

Using an AI assistant? It reads `AGENTS.md`. Log the prompts that mattered in
`PROMPTS.md`, and read every change it makes before you commit it.
