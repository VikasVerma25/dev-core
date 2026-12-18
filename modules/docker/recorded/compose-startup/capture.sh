#!/bin/sh
# Unit I1 (Compose startup order). Runs INSIDE the devcore-dind sandbox. Project name devcore-startup, removed with -v.
set -u
out=/work/out-compose-startup; rm -rf "$out"; mkdir -p "$out"
W=/work/cs; rm -rf $W; mkdir -p $W; cd $W
docker pull -q postgres:17-alpine >/dev/null; docker pull -q alpine:3.21 >/dev/null
P="-p devcore-startup"
down() { docker compose $P down -v --remove-orphans >/dev/null 2>&1; }
# The "API" connects to Postgres once at startup and exits 1 if it cannot (like many apps without retries).
API='api:
    image: alpine:3.21
    command: ["sh", "-c", "if nc -z -w 2 db 5432; then echo api: connected to db; sleep 2; else echo api: cannot reach db:5432; exit 1; fi"]'
DB='db:
    image: postgres:17-alpine
    environment: { POSTGRES_PASSWORD: example }
    mem_limit: 256m'
t() { date +%s.%N | cut -c1-14; }
logs() { docker compose $P logs --no-color --no-log-prefix "$@" 2>&1; }

# 1. depends_on (short form): order of start, not readiness
cat >compose.yaml <<EOF
services:
  $DB
  $API
    depends_on: [db]
EOF
{ echo "\$ cat compose.yaml"; cat compose.yaml
  echo "\$ docker compose up --abort-on-container-exit --exit-code-from api"
  docker compose $P up --abort-on-container-exit --exit-code-from api >/tmp/up.log 2>&1; rc=$?
  grep -E '^api-1 +\|' /tmp/up.log | sed -E 's/^api-1 +\| //'; rm -f /tmp/up.log
  echo "(exit $rc)"
  echo "\$ docker compose ps -a --format '{{.Service}} {{.State}} {{.ExitCode}}'"; docker compose $P ps -a --format '{{.Service}} {{.State}} {{.ExitCode}}'
} >"$out/01-depends-on.txt" 2>&1
down

# 2. healthcheck + condition: service_healthy
cat >compose.yaml <<EOF
services:
  $DB
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U postgres"]
      interval: 1s
      timeout: 2s
      retries: 30
  $API
    depends_on:
      db:
        condition: service_healthy
EOF
{ echo "\$ cat compose.yaml"; cat compose.yaml
  echo "\$ docker compose up -d   # then follow the api"
  s=$(t); docker compose $P up -d >/dev/null 2>&1; e=$(t)
  docker compose $P wait api >/dev/null 2>&1
  echo "\$ docker compose logs api"; logs api
  echo "\$ docker compose ps -a --format '{{.Service}} {{.State}} {{.ExitCode}}'"; docker compose $P ps -a --format '{{.Service}} {{.State}} {{.ExitCode}}'
  echo "# 'up -d' returned after $(awk "BEGIN{printf \"%.1f\", $e - $s}") s: it waited for db to become healthy before starting api"
  echo "\$ docker inspect -f '{{.State.Health.Status}} {{len .State.Health.Log}} checks' <db container>"
  docker inspect -f '{{.State.Health.Status}} {{len .State.Health.Log}} checks' "$(docker compose $P ps -q db)"
} >"$out/02-service-healthy.txt" 2>&1
down

# 3. No readiness wait, but the app retries (restart policy)
cat >compose.yaml <<EOF
services:
  $DB
  $API
    depends_on: [db]
    restart: on-failure
EOF
{ echo "\$ cat compose.yaml"; cat compose.yaml
  echo "\$ docker compose up -d && sleep 15 && docker compose logs api"
  docker compose $P up -d >/dev/null 2>&1; sleep 15
  logs api
  echo "\$ docker inspect -f '{{.RestartCount}}' <api container>"; docker inspect -f '{{.RestartCount}}' "$(docker compose $P ps -aq api)"
} >"$out/03-restart.txt" 2>&1
down

cd /; rm -rf $W
{ docker version --format 'engine={{.Server.Version}}'; docker compose version; uname -srm; date -u +%Y-%m-%dT%H:%M:%SZ; } >"$out/env.txt"
