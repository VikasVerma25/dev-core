#!/bin/sh
# Unit D2 (exit codes and restart loops). Runs INSIDE the devcore-dind sandbox (Docker 29.10.2).
set -u
out=/work/out-restarts; rm -rf "$out"; mkdir -p "$out"
IMG=python:3.12-slim
for n in w1 w2 w3 h1 x0 x1 x137; do docker rm -f $n >/dev/null 2>&1; done
# The night worker: picks up the same bad import every time it starts, and crashes.
CRASH='import sys, datetime; print(datetime.datetime.now().strftime("%H:%M:%S.%f")[:-3], "import 4711: bad header row", flush=True); sys.exit(1)'

# 1. Exit codes and how each ended
{ docker run --name x0 $IMG python -c 'print("done")' >/dev/null
  docker run --name x1 $IMG python -c "$CRASH" >/dev/null
  docker run -d --name x137 $IMG python -c 'import time; time.sleep(600)' >/dev/null; sleep 1; docker kill x137 >/dev/null
  echo "\$ docker ps -a --format 'table {{.Names}}\t{{.Status}}'"
  docker ps -a --filter name=x --format 'table {{.Names}}\t{{.Status}}'
  echo "\$ docker inspect -f '{{.Name}} exit={{.State.ExitCode}} oom={{.State.OOMKilled}} error={{.State.Error}}' x0 x1 x137"
  docker inspect -f '{{.Name}} exit={{.State.ExitCode}} oom={{.State.OOMKilled}} error={{.State.Error}}' x0 x1 x137
} >"$out/01-exit-codes.txt" 2>&1
docker rm -f x0 x1 x137 >/dev/null

# 2. A crash loop under --restart always: event times show the backoff
s=$(date +%s)
docker run -d --name w1 --restart always $IMG python -c "$CRASH" >/dev/null
sleep 30
{ echo "\$ docker ps --filter name=w1 --format '{{.Names}}  {{.Status}}'   # 30 s later"
  docker ps -a --filter name=w1 --format '{{.Names}}  {{.Status}}'
  echo "\$ docker inspect -f 'RestartCount={{.RestartCount}} ExitCode={{.State.ExitCode}} Restarting={{.State.Restarting}}' w1"
  docker inspect -f 'RestartCount={{.RestartCount}} ExitCode={{.State.ExitCode}} Restarting={{.State.Restarting}}' w1
} >"$out/02-loop-status.txt" 2>&1
e=$(date +%s)
{ echo "\$ docker events --since $s --until $e --filter container=w1 --filter event=start --filter event=die   # seconds after the first start, gap since the previous die"
  docker events --since "$s" --until "$e" --filter container=w1 --filter event=start --filter event=die --format '{{.TimeNano}} {{.Action}}' |
    awk 'NR==1{t0=$1} $2=="die"{d=$1} $2=="start"{gap = d ? sprintf("  (%.1f s after the previous die)", ($1-d)/1e9) : ""} {printf "%6.1f s  %s%s\n", ($1-t0)/1e9, $2, ($2=="start"?gap:"")}'
} >"$out/03-loop-events.txt" 2>&1
{ echo "\$ docker logs w1   # one container, every run's output"; docker logs w1 2>&1; } >"$out/04-loop-logs.txt"
{ echo "\$ docker stop w1"; docker stop w1
  sleep 3; echo "\$ docker ps -a --filter name=w1 --format '{{.Names}}  {{.Status}}'   # 3 s later"
  docker ps -a --filter name=w1 --format '{{.Names}}  {{.Status}}'
} >"$out/05-stop-ends-loop.txt" 2>&1
docker rm -f w1 >/dev/null

# 3. on-failure with a retry limit, and a clean exit under on-failure
docker run -d --name w2 --restart on-failure:3 $IMG python -c "$CRASH" >/dev/null
docker run -d --name w3 --restart on-failure $IMG python -c 'print("all imports done")' >/dev/null
sleep 12
{ echo "\$ docker run -d --name w2 --restart on-failure:3 ...   # crashes every time"
  echo "\$ docker run -d --name w3 --restart on-failure ...     # exits 0"
  echo "\$ docker ps -a --format 'table {{.Names}}\t{{.Status}}'   # 12 s later"
  docker ps -a --filter name=w2 --filter name=w3 --format 'table {{.Names}}\t{{.Status}}'
  echo "\$ docker inspect -f '{{.Name}} RestartCount={{.RestartCount}} ExitCode={{.State.ExitCode}}' w2 w3"
  docker inspect -f '{{.Name}} RestartCount={{.RestartCount}} ExitCode={{.State.ExitCode}}' w2 w3
} >"$out/06-on-failure.txt" 2>&1
docker rm -f w2 w3 >/dev/null

# 4. --rm with a restart policy
{ echo "\$ docker run --rm --restart always $IMG true"; docker run --rm --restart always $IMG true; echo "exit code: $?"; } >"$out/07-rm-restart.txt" 2>&1

# 5. A failing health check does not restart anything (Docker Engine, no orchestrator)
docker run -d --name h1 --restart always --health-cmd 'exit 1' --health-interval 1s --health-retries 2 $IMG python -c 'import time; time.sleep(600)' >/dev/null
sleep 8
{ echo "\$ docker run -d --name h1 --restart always --health-cmd 'exit 1' --health-interval 1s --health-retries 2 ...   # app keeps running"
  echo "\$ docker ps --filter name=h1 --format '{{.Names}}  {{.Status}}'   # 8 s later"
  docker ps --filter name=h1 --format '{{.Names}}  {{.Status}}'
  echo "\$ docker inspect -f 'Health={{.State.Health.Status}} FailingStreak={{.State.Health.FailingStreak}} RestartCount={{.RestartCount}} Running={{.State.Running}}' h1"
  docker inspect -f 'Health={{.State.Health.Status}} FailingStreak={{.State.Health.FailingStreak}} RestartCount={{.RestartCount}} Running={{.State.Running}}' h1
} >"$out/08-unhealthy.txt" 2>&1
docker rm -f h1 >/dev/null

{ docker version --format 'engine={{.Server.Version}}'; uname -srm; date -u +%Y-%m-%dT%H:%M:%SZ; } >"$out/env.txt"
