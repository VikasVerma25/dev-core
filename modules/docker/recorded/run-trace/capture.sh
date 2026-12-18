#!/bin/sh
# Unit B2 (what happens on docker run). Runs INSIDE the devcore-dind sandbox (Docker 29.10.2, embedded containerd).
set -u
out=/work/out-run-trace; rm -rf "$out"; mkdir -p "$out"
IMG=python:3.12-slim; SMALL=alpine:3.21
docker rm -f api >/dev/null 2>&1
r() { name=$1; shift; { echo "\$ $*"; "$@" 2>&1; echo "exit code: $?"; } >"$out/$name.txt"; }

# 1. The chain while a container runs
docker run -d --name api $IMG python -c 'import time; time.sleep(600)' >/dev/null; sleep 1
id=$(docker inspect -f '{{.Id}}' api); pid=$(docker inspect -f '{{.State.Pid}}' api)
{ echo "\$ docker version --format '{{range .Server.Components}}{{.Name}} {{.Version}}; {{end}}'"
  docker version --format '{{range .Server.Components}}{{.Name}} {{.Version}}; {{end}}'; echo
  echo "\$ ps -o pid,ppid,args   # dockerd, the shim and the app (runc is not running: it exited after starting the app)"
  ps -o pid,ppid,args | awk -v p="$pid" 'NR==1 || $1==p || /dockerd|containerd|runc/' | grep -v awk | cut -c1-110
  echo "\$ netstat -xlp | grep containerd.sock   # which process serves containerd's API"
  netstat -xlp 2>/dev/null | grep 'containerd.sock$' | awk '{print $(NF-1), $NF}'
} >"$out/01-chain.txt" 2>&1

# 2. The OCI bundle runc was given, and runc's own view
b=/var/run/docker/containerd/daemon/io.containerd.runtime.v2.task/moby/$id
{ echo "\$ ls <bundle dir of api>"; ls "$b"
  echo "\$ <summary of config.json>"
  docker run --rm -v "$b/config.json:/c.json:ro" $IMG python -c '
import json; c = json.load(open("/c.json"))
print("ociVersion:", c["ociVersion"])
print("process.args:", c["process"]["args"])
print("root.path:", c["root"]["path"])
print("namespaces:", [n["type"] for n in c["linux"]["namespaces"]])
print("memory limit:", c["linux"].get("resources", {}).get("memory"))
print("capabilities (bounding):", len(c["process"]["capabilities"]["bounding"]))'
  echo "\$ runc --root /var/run/docker/runtime-runc/moby list"
  runc --root /var/run/docker/runtime-runc/moby list | awk '{printf "%-14s %-7s %-9s %s\n", substr($1,1,12), $2, $3, $4}'
} >"$out/02-bundle.txt" 2>&1
docker rm -f api >/dev/null

# 3. Timing: warm runs and a cold run that must pull first
{ for i in 1 2 3; do echo "\$ time docker run --rm $IMG true"; ( time docker run --rm $IMG true ) 2>&1 | grep real; done
  docker image rm -f $SMALL >/dev/null 2>&1
  echo "\$ time docker run --rm $SMALL true   # image not on this host yet"; ( time docker run --rm $SMALL true ) 2>&1 | grep -v '^user\|^sys'
  echo "\$ time docker run --rm $SMALL true   # second time"; ( time docker run --rm $SMALL true ) 2>&1 | grep real
} >"$out/03-timing.txt" 2>&1
docker image rm -f $SMALL >/dev/null 2>&1

# 4. Events for one run, times relative to the first event
s=$(date +%s); docker run --rm --name ev $IMG true; e=$(( $(date +%s) + 1 ))
{ echo "\$ docker events --since $s --until $e --filter container=ev --format '{{.TimeNano}} {{.Action}}'   # ms after the first event"
  docker events --since "$s" --until "$e" --filter container=ev --format '{{.TimeNano}} {{.Action}}' |
    awk 'NR==1{t0=$1} {printf "%6.0f ms  %s\n", ($1-t0)/1e6, $2}'
} >"$out/04-events.txt" 2>&1

# 5. Where each kind of failure comes from
r 05-err-cli docker run --rm --memroy 256m $IMG true
r 06-err-image docker run --rm devcore-does-not-exist:1.0 true
r 07-err-daemon docker run --rm -m 1k $IMG true
r 08-err-notfound docker run --rm $IMG tally-api
r 09-err-notexec docker run --rm $IMG /etc/hostname
r 10-app-exit docker run --rm $IMG python -c 'import sys; print("import failed: bad header row", file=sys.stderr); sys.exit(3)'

{ docker version --format 'engine={{.Server.Version}}'; uname -srm; echo "cgroup: $(stat -fc %T /sys/fs/cgroup)"
  echo "containerd: embedded in dockerd (no system containerd installed)"; date -u +%Y-%m-%dT%H:%M:%SZ; } >"$out/env.txt"
