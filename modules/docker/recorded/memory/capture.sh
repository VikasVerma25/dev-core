#!/bin/sh
# Unit G1 (memory limits). Runs INSIDE the devcore-dind sandbox (Docker 29.10.2, cgroup v1).
# Every allocation runs in a container capped at 64 MB with no extra swap, so only that container is affected.
set -u
out=/work/out-memory; rm -rf "$out"; mkdir -p "$out"
IMG=python:3.12-slim
LIM="-m 64m --memory-swap 64m"
for n in m1 m2 m3 m4; do docker rm -f $n >/dev/null 2>&1; done
# The import: reads rows into memory, 10 MB at a time, reporting progress
IMPORT='import sys
rows = []
for i in range(1, 21):
    rows.append(bytearray(10 * 1024 * 1024))
    print(f"loaded {i * 10} MB of the CSV", flush=True)
print("import done", flush=True)'

# 1. PID 1 runs out of memory
docker run --name m1 $LIM $IMG python -c "$IMPORT" >/dev/null 2>&1
{ echo "\$ docker run --name m1 -m 64m --memory-swap 64m python:3.12-slim python -c '<import 200 MB>'"
  echo "\$ docker logs m1"; docker logs m1 2>&1
  echo "\$ docker inspect -f 'exit={{.State.ExitCode}} OOMKilled={{.State.OOMKilled}} error={{.State.Error}}' m1"
  docker inspect -f 'exit={{.State.ExitCode}} OOMKilled={{.State.OOMKilled}} error={{.State.Error}}' m1
} >"$out/01-pid1-oom.txt" 2>&1
docker rm m1 >/dev/null

# 2. A child process runs out of memory; PID 1 survives
docker run -d --name m2 $LIM $IMG python -c "import subprocess, sys, time
r = subprocess.run([sys.executable, '-c', '''$IMPORT'''])
print('import worker ended with return code', r.returncode, flush=True)
time.sleep(600)" >/dev/null
sleep 6
{ echo "\$ docker run -d --name m2 -m 64m --memory-swap 64m ... python -c '<main process runs the import in a child process>'"
  echo "\$ docker logs m2"; docker logs m2 2>&1
  echo "\$ docker ps --filter name=m2 --format '{{.Names}}  {{.Status}}'"; docker ps --filter name=m2 --format '{{.Names}}  {{.Status}}'
  echo "\$ docker inspect -f 'Running={{.State.Running}} exit={{.State.ExitCode}} OOMKilled={{.State.OOMKilled}}' m2"
  docker inspect -f 'Running={{.State.Running}} exit={{.State.ExitCode}} OOMKilled={{.State.OOMKilled}}' m2
} >"$out/02-child-oom.txt" 2>&1
docker rm -f m2 >/dev/null

# 3. Page cache counts toward the limit but is reclaimed, not killed for
docker run -d --name m3 $LIM $IMG sh -c 'dd if=/dev/zero of=/tmp/big bs=1M count=200 2>&1 | tail -n 1; sleep 600' >/dev/null
sleep 8
cg=$(find /sys/fs/cgroup/memory -type d -name "$(docker inspect -f '{{.Id}}' m3)" | head -n1)
{ echo "\$ docker run -d --name m3 -m 64m --memory-swap 64m ... sh -c 'dd if=/dev/zero of=/tmp/big bs=1M count=200'   # writes a 200 MB file"
  echo "\$ docker logs m3"; docker logs m3 2>&1
  echo "\$ docker inspect -f 'Running={{.State.Running}} OOMKilled={{.State.OOMKilled}}' m3"; docker inspect -f 'Running={{.State.Running}} OOMKilled={{.State.OOMKilled}}' m3
  echo "\$ grep -E '^(cache|rss|total_inactive_file|hierarchical_memory_limit) ' <m3 cgroup>/memory.stat   # bytes, cgroup v1"
  grep -E '^(cache|rss|total_inactive_file|hierarchical_memory_limit) ' "$cg/memory.stat"
  echo "\$ cat <m3 cgroup>/memory.usage_in_bytes"; cat "$cg/memory.usage_in_bytes"
  echo "\$ docker stats --no-stream --format '{{.Name}}  {{.MemUsage}}  {{.MemPerc}}' m3"
  docker stats --no-stream --format '{{.Name}}  {{.MemUsage}}  {{.MemPerc}}' m3
} >"$out/03-page-cache.txt" 2>&1
docker rm -f m3 >/dev/null

# 4. What the app can see: /proc/meminfo is the host's, the cgroup holds the limit
{ echo "\$ docker run --rm -m 64m python:3.12-slim sh -c 'grep MemTotal /proc/meminfo; cat /sys/fs/cgroup/memory/memory.limit_in_bytes'"
  docker run --rm -m 64m $IMG sh -c 'grep MemTotal /proc/meminfo; cat /sys/fs/cgroup/memory/memory.limit_in_bytes'
  echo "\$ docker run --rm python:3.12-slim cat /sys/fs/cgroup/memory/memory.limit_in_bytes   # no -m"
  docker run --rm $IMG cat /sys/fs/cgroup/memory/memory.limit_in_bytes
  echo "\$ docker run --rm -m 64m python:3.12-slim python -c 'import os; print(os.sysconf(\"SC_PAGE_SIZE\") * os.sysconf(\"SC_PHYS_PAGES\") // 2**20, \"MiB\")'"
  docker run --rm -m 64m $IMG python -c 'import os; print(os.sysconf("SC_PAGE_SIZE") * os.sysconf("SC_PHYS_PAGES") // 2**20, "MiB")'
} >"$out/04-what-app-sees.txt" 2>&1

# 5. docker stats on a steady container
docker run -d --name m4 $LIM $IMG python -c 'b = bytearray(30 * 1024 * 1024); import time; time.sleep(600)' >/dev/null
sleep 3
{ echo "\$ docker stats --no-stream --format 'table {{.Name}}\t{{.MemUsage}}\t{{.MemPerc}}' m4   # holds 30 MB"
  docker stats --no-stream --format 'table {{.Name}}\t{{.MemUsage}}\t{{.MemPerc}}' m4
} >"$out/05-stats.txt" 2>&1
docker rm -f m4 >/dev/null

{ docker version --format 'engine={{.Server.Version}}'; uname -srm; echo "cgroup: v1 (memory controller at /sys/fs/cgroup/memory)"; date -u +%Y-%m-%dT%H:%M:%SZ; } >"$out/env.txt"
