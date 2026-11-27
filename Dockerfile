# One image with the API and the built web app: http://localhost:8000
# Build: docker compose up --build

# 1. Build the React app.
FROM node:20-slim AS web
WORKDIR /app/web
COPY web/package.json web/package-lock.json ./
RUN npm ci
COPY web/ ./
RUN npm run build

# 2. Python environment with uv, then add the built web app.
FROM python:3.12-slim
COPY --from=ghcr.io/astral-sh/uv:0.12.24 /uv /uvx /bin/
WORKDIR /app
ENV UV_LINK_MODE=copy UV_COMPILE_BYTECODE=1
COPY pyproject.toml uv.lock* README.md ./
# simdes comes from the "simdes" build context in docker-compose.yml.
COPY --from=simdes . vendor/simdes/
COPY src/ src/
# Point uv at that copy (inside the course repo, pyproject.toml points two folders up).
RUN sed -i 's#path = "../../simdes", editable = true#path = "vendor/simdes"#' pyproject.toml \
 && uv sync --no-dev
COPY --from=web /app/web/dist web/dist
EXPOSE 8000
CMD ["uv", "run", "--no-sync", "uvicorn", "simproject.api:app", "--host", "0.0.0.0", "--port", "8000"]
