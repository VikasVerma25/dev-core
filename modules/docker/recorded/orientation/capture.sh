#!/bin/sh
# First everyday commands for unit A0, recorded INSIDE the devcore-dind sandbox with the Tally fixture at /work/tally.
set -u
cd /work/tally
out=/work/out-orientation; rm -rf "$out"; mkdir -p "$out"
cp Dockerfile.ordered Dockerfile
r() { name=$1; shift; { echo "\$ $*"; "$@" 2>&1; } >"$out/$name.txt"; }
docker rm -f api >/dev/null 2>&1
r 01-build docker build -q -t tally .
r 02-images docker image ls tally
r 03-run docker run -d --name api -p 8000:8000 tally
sleep 2
r 04-ps docker ps --format 'table {{.ID}}\t{{.Image}}\t{{.Status}}\t{{.Ports}}\t{{.Names}}'
r 05-curl wget -qO- http://localhost:8000/health
r 06-logs docker logs api
r 07-exec docker exec api ls /app
r 08-stop docker stop api
r 09-ps-a docker ps -a --filter name=api --format 'table {{.Image}}\t{{.Status}}\t{{.Names}}'
r 10-rm docker rm api
{ docker version --format 'engine={{.Server.Version}}'; uname -srm; date -u +%Y-%m-%dT%H:%M:%SZ; } >"$out/env.txt"
