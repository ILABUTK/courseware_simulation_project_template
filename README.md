# Simulation study starter

A complete, working simulation project to start from: a model, tests, a REST
API, a web app that animates the model, Docker, and CI. The starter model is a
simple queue (M/M/c). Your job is to replace it with your own system and tell
its story.

![The starter app mid-run: twelve customers wait while both servers are busy, and the chart traces the number in system.](docs/screenshots/app-animation.png)

*The starter app, paused mid-run: the animation replays the model's own trace.*

![The starter app's inputs and the 20-replication result: mean wait with a 95% confidence interval, next to the Erlang C value.](docs/screenshots/app-results.png)

*The results view: 20 replications give a mean wait with a 95% confidence interval, compared with theory.*

```
src/simproject/model.py      the simulation model (start here)
src/simproject/scenarios.py  the alternatives you compare
src/simproject/api.py        REST API the web app calls (FastAPI)
tests/                       verification: model vs. theory, API checks
web/                         React app: animation, charts, controls
docs/study.md                your study, stage by stage
PROMPTS.md                   log of the AI prompts you used
AGENTS.md                    instructions your AI assistant reads
.devcontainer/               the course's standard environment
```

Everything runs in Docker: you write and test your code inside this repo's
**dev container**, and the finished product starts with
`docker compose up --build`. You do not install Python, uv or Node on your own
computer.

## 1. Prerequisites

- **Docker Desktop**: on Windows 10/11 with WSL 2, or on macOS (Apple silicon
  or Intel). On Linux, Docker Engine with the Compose plugin.
- **VS Code** with the **Dev Containers** extension (`ms-vscode-remote.remote-containers`).
- **Git**, and a GitHub account.
- Hardware: virtualization turned on in the BIOS/UEFI (Windows), about 15 GB
  of free disk, 8 GB of RAM or more recommended.

No machine that can run Docker? Use GitHub Codespaces (section 5).

## 2. Open it in the dev container

1. Get your own copy: on this repo's page click **Use this template → Create a
   new repository** (owner: you; private).
2. Start Docker Desktop and wait until it says it is running.
3. Clone **your** repo. On Windows, clone it inside WSL (e.g. in `~/projects`
   in an Ubuntu terminal): files on `C:\` are much slower in a container.
4. In VS Code, install the **Dev Containers** extension (Microsoft,
   `ms-vscode-remote.remote-containers`) if you do not have it.
5. **File → Open Folder…** and choose the repository folder itself: the one
   that holds `.devcontainer/` and `README.md` (not its parent folder).
6. **Reopen it in the container.** VS Code may offer a **Reopen in Container**
   button at the bottom right; if it does not (or you dismissed it), do it
   yourself, either way:
   - press **Cmd+Shift+P** (macOS) or **Ctrl+Shift+P** (Windows, Linux), type
     `Reopen in Container`, and choose **Dev Containers: Reopen in Container**; or
   - click the remote button at the **far bottom-left** of the window (the
     `><` icon) and choose **Reopen in Container**.

The window reloads and the first build starts ("Starting Dev Container (show
log)" at the bottom right); it takes a few minutes. It installs uv, Node 20 and
Docker in the container, then runs `uv sync` and `npm ci`. When it finishes, the
bottom-left corner says **Dev Container: Simulation study**. Now open a terminal
(**Terminal → New Terminal**): it runs inside the container, and its prompt
starts with `vscode ➜ /workspaces/...` (VS Code may add `(simproject)` in front: it turned on the
project's Python for you, which is fine; `uv run ...` works either way). A prompt with your own user name and
computer (such as `you@your-mac`) is a terminal on your computer, not in the
container.

The Docker extension's **Containers** list (the whale or box icon in the side
bar) only shows containers; you do not work there. The next time you open the
folder, VS Code reopens it in the container (or offers to).

## 3. Run the tests and the app (inside the container)

Nothing to start first: the **dev container** from section 2 is where you work,
and a terminal opened in VS Code after "Reopen in Container" is already inside
it. Check before you type: the bottom-left corner says **Dev Container:
Simulation study**, and the prompt starts with `vscode ➜`. If it does not, you
are in a terminal on your own computer; reopen the folder in the container.

> **Two containers, two jobs.** The *dev container* (sections 2–3) is your
> workbench: Python, uv, Node and your editor's terminal. `docker compose up`
> (section 4) builds a *different* container, the finished product, the way it
> will be graded. You do not need it to run the tests or the lecture code.

```bash
uv run pytest                                   # run the tests
uv run ruff check .                             # lint
uv run serve                                    # start the API; it prints its address
```

`uv run serve` uses port 8000, or the next free port if 8000 is taken, and
prints which one. `PORT=8050 uv run serve` asks for an exact port.

In a second terminal, once the API is running:

```bash
cd web
npm run dev                                     # web app, usually http://localhost:5173
```

VS Code forwards the container's ports to your computer, so open the printed
address in your browser as usual. The web app sends its requests to the API,
so keep both running. It finds the API's port in `.api-port`, written by
`uv run serve`; if you restart the API on a different port, restart
`npm run dev` too.

If you add a Python package (`uv add ...`) or an npm package, run the command
in the container terminal. If the container itself ever seems broken, press F1
and run **Dev Containers: Rebuild Container**.

## 3a. Your AI assistant, in the container

The container comes with two assistants; use either (or both). Each needs your own account.

- **GitHub Copilot**: the chat icon in VS Code's side bar. Free for students through
  [GitHub Education](https://education.github.com/pack); sign in with the GitHub account you use for this repo.
- **Claude Code**: the Claude icon in VS Code, or type `claude` in the container's terminal and sign in.
  It needs a Claude account.

Both read `AGENTS.md` (Claude Code through `CLAUDE.md`): the rules of this repo, such as running the
tests after every model change and never weakening a test. Whatever an assistant tells you, check it
by running it: a test, a hand calculation, a number you already know. Log the prompts that mattered in
`PROMPTS.md`. Sign-ins survive "Rebuild Container".

## 3b. Lecture code: `uv run get`

The same dev container runs every lecture's code. In its terminal:

```bash
uv run get M04                                  # the module's code released so far, into course/
uv run python course/modules/M04_python_tools/code/l09_simpy_from_zero_start.py
uv run pytest course/modules/M04_python_tools/code
```

It asks once for the class passcode (on Canvas). Files land at the same paths as in the
course, so a command on a slide works as it is. `get` never overwrites a file you have
changed (`--force` does). Run cells one at a time with Shift+Enter in VS Code. In class you
type into the starter files (`*_start.py`); anything else of your own goes in `work/` (for
example `work/L09/`). `course/` is a copy git ignores, so copy what you want to keep into `work/`.
No network? Download the module's zip from the student site and unzip it here.

## 4. Run the product: `docker compose up --build`

The product is one image with the API and the built web app. From the repo
folder, in the dev container's terminal (or any terminal on your computer):

```bash
docker compose up --build                       # app at http://localhost:8000
```

If port 8000 is already in use (for example by `uv run serve`), pick another:

```bash
PORT=8010 docker compose up --build             # macOS / Linux / WSL / dev container: http://localhost:8010
$env:PORT=8010; docker compose up --build       # Windows PowerShell
```

The log line `Uvicorn running on http://0.0.0.0:8000` is the port *inside*
the container; open the address in the line `Open the app at ...` instead.
Stop it with Ctrl+C, then `docker compose down`.

This is the acceptance check for the final product: it must start this way
from a clean clone. CI builds the image on every push, so a broken
`Dockerfile` shows up as a failed check.

## 5. GitHub Codespaces (no Docker on your machine)

For a Chromebook, a locked-down or very old laptop: on your repo's GitHub page,
click **Code → Codespaces → Create codespace on main**. It builds the same dev
container in the cloud and opens VS Code in the browser; everything in
sections 3 and 4 works the same, and Codespaces forwards the ports for you
(see the **Ports** panel). Students get free Codespaces hours through
[GitHub Education](https://education.github.com/). Stop the codespace when you
are done so it does not use up your hours.

## 6. Remote machines and port forwarding

**Working on a remote machine** (VS Code Remote-SSH, a lab server)? The
browser runs on your own computer, so `localhost` there is not the server.
In VS Code, open the **Ports** panel, choose **Forward a Port**, and enter the
port (8000, 5173, or your `PORT`). Dev containers and Codespaces forward
ports for you.

## Without Docker (not supported)

If you already know uv and Node: `uv sync`, `uv run pytest`, `uv run serve`,
and `cd web && npm install && npm run dev` work outside the container with
uv 0.12.24 and Node 20. The course does not support this setup; graded work
must run in the dev container and with `docker compose up --build`.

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
5. **Communicate**: adapt the web app, replace the screenshots in
   `docs/screenshots/` with your own, and write up the results.

Using an AI assistant? It reads `AGENTS.md`. Log the prompts that mattered in
`PROMPTS.md`, and read every change it makes before you commit it.

## License

The template is under the [MIT License](LICENSE). What you build with it is yours: keep the
notice for the template code, and license your own work as your team and course require.
