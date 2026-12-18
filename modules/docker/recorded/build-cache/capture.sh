#!/bin/sh
# Records real build-cache behaviour for unit C1. Runs INSIDE the devcore-dind sandbox
# (Docker 29.x), with the Tally fixture at /work/tally. Writes outputs to /work/out.
set -eu
cd /work/tally
out=/work/out; rm -rf "$out"; mkdir -p "$out"
b() { docker build --progress=plain -f "$1" -t "devcore-tally:$2" . >"$out/$3.log" 2>&1; }

docker builder prune -af >/dev/null
b Dockerfile.naive naive 01-naive-cold
echo "# edit" >> app.py
b Dockerfile.naive naive 02-naive-after-app-edit
b Dockerfile.ordered ordered 03-ordered-first
echo "# edit" >> app.py
b Dockerfile.ordered ordered 04-ordered-after-app-edit
b Dockerfile.cleanup cleanup 05-cleanup
docker history --format '{{.Size}}\t{{.CreatedBy}}' devcore-tally:cleanup >"$out/06-history-cleanup.txt"
docker image ls --format '{{.Repository}}:{{.Tag}}\t{{.Size}}' devcore-tally >"$out/07-image-sizes.txt"
{ docker version --format 'engine={{.Server.Version}}'; docker buildx version; uname -srm; docker info --format 'cgroup={{.CgroupVersion}} driver={{.Driver}}'; date -u +%Y-%m-%dT%H:%M:%SZ; } >"$out/env.txt"
