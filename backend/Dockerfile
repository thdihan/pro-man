# ProMan API + MCP server (FastAPI, Python 3.12)
FROM python:3.12-slim AS base
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 PIP_NO_CACHE_DIR=1 PIP_DISABLE_PIP_VERSION_CHECK=1
WORKDIR /app

COPY pyproject.toml ./
COPY proman ./proman
RUN pip install .

FROM base AS test
COPY tests ./tests
RUN pip install ".[dev]"
CMD ["pytest", "-q"]

FROM base AS runtime
# Listen on all interfaces inside the container; compose publishes the port on 127.0.0.1 only.
ENV PROMAN_HOST=0.0.0.0 PROMAN_PORT=4318
EXPOSE 4318
HEALTHCHECK --interval=10s --timeout=3s --start-period=5s --retries=5 \
  CMD python -c "import urllib.request,sys; sys.exit(0 if urllib.request.urlopen('http://127.0.0.1:4318/api/health').status == 200 else 1)"
CMD ["proman-api"]
