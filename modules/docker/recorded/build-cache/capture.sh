#!/bin/sh
# Records real build-cache behaviour for unit C1. Runs INSIDE the devcore-dind sandbox (Docker 29.x),
# with the Tally fixture at /work/tally (copied, never modified). Writes outputs to /work/out.
set -eu
out=/work/out; rm -rf "$out"; mkdir -p "$out"
rm -rf /work/run; cp -r /work/tally /work/run; cd /work/run
b() { docker build --progress=plain -f "$1" -t "devcore-tally:$2" . >"$out/$3.log" 2>&1; }

docker builder prune -af >/dev/null

# Source change, naive vs dependency-first ordering
b Dockerfile.naive naive 01-naive-cold
echo "# edit" >> app.py
b Dockerfile.naive naive 02-naive-after-app-edit
b Dockerfile.ordered ordered 03-ordered-first
echo "# edit" >> app.py
b Dockerfile.ordered ordered 04-ordered-after-app-edit

# Cleanup in a later layer does not shrink the image
b Dockerfile.cleanup cleanup 05-cleanup
docker history --format '{{.Size}}\t{{.CreatedBy}}' devcore-tally:cleanup >"$out/06-history-cleanup.txt"
docker image ls --format '{{.Repository}}:{{.Tag}}\t{{.Size}}' devcore-tally >"$out/07-image-sizes.txt"

# Dependency change with dependency-first ordering
echo "# pinned for Tally" >> requirements.txt
b Dockerfile.ordered ordered 08-ordered-after-requirements-edit

# A new commit changes .git/, which COPY . . picks up unless .dockerignore excludes it
mkdir -p .git && echo "ref: refs/heads/main" > .git/HEAD
b Dockerfile.naive naive 09a-naive-git-baseline
echo "commit 2" >> .git/HEAD
b Dockerfile.naive naive 09b-naive-after-git-change
printf '.git/\n' > .dockerignore
b Dockerfile.naive naive 10a-naive-dockerignore-baseline
echo "commit 3" >> .git/HEAD
b Dockerfile.naive naive 10b-naive-dockerignore-after-git-change
rm .dockerignore

# The base image tag moves upstream: a local registry plays "Docker Hub" (sandbox-internal port only)
docker rm -fv devcore-registry >/dev/null 2>&1 || true
docker run -d --name devcore-registry -p 127.0.0.1:5000:5000 registry:2 >/dev/null; sleep 3
docker tag python:3.12-slim localhost:5000/pybase:3.12 && docker push -q localhost:5000/pybase:3.12 >/dev/null
sed 's#^FROM python:3.12-slim#FROM localhost:5000/pybase:3.12#' Dockerfile.ordered > Dockerfile.base
b Dockerfile.base base 11a-base-baseline
printf 'FROM python:3.12-slim\nRUN echo "security patch" > /etc/base-patch\n' | docker build -q -t localhost:5000/pybase:3.12 - >/dev/null
docker push -q localhost:5000/pybase:3.12 >/dev/null
docker image rm localhost:5000/pybase:3.12 >/dev/null   # this machine no longer has the new base locally
b Dockerfile.base base 11b-base-after-upstream-update
docker rm -fv devcore-registry >/dev/null   # -v: also remove its anonymous volume

{ docker version --format 'engine={{.Server.Version}}'; docker buildx version; uname -srm; docker info --format 'cgroup={{.CgroupVersion}} driver={{.Driver}}'; date -u +%Y-%m-%dT%H:%M:%SZ; } >"$out/env.txt"
