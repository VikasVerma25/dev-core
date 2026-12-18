#!/bin/sh
# Unit A1 (why containers: "works on my machine"). Runs INSIDE the devcore-dind sandbox.
# Expects the Tally fixture at /work/tally. Pulls python:3.7-slim and removes it at the end, plus devcore-why:* images.
set -u
out=/work/out-why; rm -rf "$out"; mkdir -p "$out"
W=/work/why; rm -rf $W; cp -r /work/tally $W; cd $W
clean() { docker rmi -f devcore-why:1 >/dev/null 2>&1; }
clean
docker pull -q python:3.12-slim >/dev/null; docker pull -q python:3.7-slim >/dev/null; docker pull -q alpine:3.21 >/dev/null

# 1. Two "laptops": the same requirements.txt on the Python each one happens to have
{ echo "\$ cat requirements.txt"; cat requirements.txt
  for v in 3.12 3.7; do
    echo "# laptop with Python $v"
    echo "\$ docker run --rm -v \$PWD:/src -w /src python:$v-slim sh -c 'python --version; pip install -q -r requirements.txt'"
    docker run --rm -v $W:/src -w /src python:$v-slim sh -c 'python --version; pip install -q --disable-pip-version-check --root-user-action=ignore -r requirements.txt' >/tmp/o 2>&1; rc=$?
    grep -vE '^\s*$|WARNING: Running pip as|notice\]' /tmp/o | head -n 4; echo "(exit $rc)"
  done; rm -f /tmp/o
} >"$out/01-two-laptops.txt" 2>&1

# 2. Ship the environment: build once, every run gets the same Python and packages
docker build -q -f Dockerfile.ordered -t devcore-why:1 . >/dev/null
{ echo "\$ docker build -t tally:1 .   (once, in CI)"
  echo "\$ docker image inspect -f '{{.Id}}' tally:1"; docker image inspect -f '{{.Id}}' devcore-why:1 | sed -E 's/(sha256:[0-9a-f]{12})[0-9a-f]+/\1…/'
  for n in 1 2; do
    echo "# run $n"
    echo "\$ docker run --rm tally:1 sh -c 'python --version; pip list 2>/dev/null | grep -iE \"^(flask|requests) \"'"
    docker run --rm devcore-why:1 sh -c 'python --version; pip list 2>/dev/null | grep -iE "^(flask|requests) "'
  done
} >"$out/02-same-image.txt" 2>&1

# 3. What a container costs: start time and memory of a tiny one
{ for n in 1 2 3; do
    echo "\$ time docker run --rm alpine:3.21 true   # run $n"
    { time docker run --rm alpine:3.21 true; } 2>&1 | grep real
  done
  docker run -d --name devcore-why-idle --memory 32m alpine:3.21 sleep 60 >/dev/null; sleep 2
  echo "\$ docker stats --no-stream --format '{{.Name}} {{.MemUsage}}' devcore-why-idle"
  docker stats --no-stream --format '{{.Name}} {{.MemUsage}}' devcore-why-idle
  echo "\$ docker top devcore-why-idle -o pid,comm"; docker top devcore-why-idle -o pid,comm | sed -E 's/^ *[0-9]+/<host-pid>/'
  docker rm -f devcore-why-idle >/dev/null
} >"$out/03-cost.txt" 2>&1

clean; docker rmi -f python:3.7-slim >/dev/null 2>&1
cd /; rm -rf $W
{ docker version --format 'engine={{.Server.Version}}'; uname -srm; date -u +%Y-%m-%dT%H:%M:%SZ; } >"$out/env.txt"
