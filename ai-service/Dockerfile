FROM python:3.12-slim-bookworm
RUN apt-get update && apt-get install --no-install-recommends -y libgomp1 && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY requirements.txt .
RUN --mount=type=secret,id=ca_bundle if [ -f /run/secrets/ca_bundle ]; then export PIP_CERT=/run/secrets/ca_bundle; fi; python -m pip install --no-cache-dir -r requirements.txt
COPY services/ services/
COPY app/ app/
USER 10001
ENV PYTHONDONTWRITEBYTECODE=1
ENTRYPOINT ["python","-m","uvicorn","app.main:app","--host","127.0.0.1","--port","8091","--no-access-log","--limit-concurrency","8"]
