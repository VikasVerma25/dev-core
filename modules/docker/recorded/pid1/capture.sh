#!/bin/sh
# Unit D1 (PID 1 and signals). Runs INSIDE the devcore-dind sandbox. Each case: start, show PID 1, time docker stop, exit code.
set -u
out=/work/out-pid1; rm -rf "$out"; mkdir -p "$out"
SLIM=python:3.12-slim; ALP=python:3.12-alpine
docker pull -q $ALP >/dev/null
NOH='import time; print("ready", flush=True); time.sleep(600)'
H='import signal, sys, time
def bye(*_):
    print("SIGTERM received, finishing work", flush=True); sys.exit(0)
signal.signal(signal.SIGTERM, bye); print("ready", flush=True); time.sleep(600)'

case_() { # name, then docker run args
  n=$1; shift
  docker rm -f "$n" >/dev/null 2>&1
  docker run -d --name "$n" "$@" >/dev/null; sleep 2
  {
    echo "\$ docker run -d --name $n $*" | tr '\n' ' ' | sed 's/  */ /g'; echo
    printf 'PID 1 inside the container: '; docker exec "$n" cat /proc/1/cmdline | tr '\0' ' '; echo
    s=$(date +%s); docker stop "$n" >/dev/null; e=$(date +%s)
    echo "\$ docker stop $n   # took $((e - s)) s"
    echo "exit code: $(docker inspect -f '{{.State.ExitCode}}' "$n")"
    echo "logs:"; docker logs "$n" 2>&1 | sed 's/^/  /'
  } >"$out/$n.txt" 2>&1
  docker rm "$n" >/dev/null
}
case_ 01-exec-nohandler $SLIM python -c "$NOH"
case_ 02-exec-nohandler-init --init $SLIM python -c "$NOH"
case_ 03-exec-handler $SLIM python -c "$H"
case_ 04-shell-debian-handler $SLIM sh -c "python -c '$H'"
case_ 05-shell-alpine-handler $ALP sh -c "python -c '$H'"
case_ 06-exec-handler-init --init $SLIM python -c "$H"
case_ 07-shell-debian-handler-init --init $SLIM sh -c "python -c '$H'"
docker image rm -f $ALP >/dev/null
{ docker version --format 'engine={{.Server.Version}}'; uname -srm; date -u +%Y-%m-%dT%H:%M:%SZ; } >"$out/env.txt"
