#!/bin/sh
# Unit H2 (choosing a base image). Runs INSIDE the devcore-dind sandbox. Pulls ~1.5 GB of public images and removes the
# ones this script added at the end (python:3.12-slim and alpine:3.21 are kept: other captures use them).
set -u
out=/work/out-base-images; rm -rf "$out"; mkdir -p "$out"
W=/work/base; rm -rf $W; mkdir -p $W
EXTRA="ubuntu:24.04 debian:12-slim python:3.12 python:3.12-alpine gcr.io/distroless/python3-debian12 busybox:1.37-musl"
for i in $EXTRA python:3.12-slim alpine:3.21; do docker pull -q "$i" >/dev/null; done
printf 'FROM busybox:1.37-musl AS bb\nFROM scratch\nCOPY --from=bb /bin/busybox /busybox\nENTRYPOINT ["/busybox"]\nCMD ["echo", "hello from scratch"]\n' >$W/Dockerfile
docker build -q -t devcore-scratch $W >/dev/null

# 1. Size on disk (docker image ls, uncompressed as stored locally)
{ echo "\$ docker image ls --format '{{.Repository}}:{{.Tag}} {{.Size}}'   (selected)"
  for i in ubuntu:24.04 debian:12-slim alpine:3.21 python:3.12 python:3.12-slim python:3.12-alpine gcr.io/distroless/python3-debian12 devcore-scratch:latest; do
    docker image ls --format '{{.Repository}}:{{.Tag}} {{.Size}}' "$i" | head -n1
  done
} >"$out/01-sizes.txt" 2>&1

# 2. What is inside: shell, package manager, package count, C library
probe='pm=none; for p in apt-get apk; do command -v $p >/dev/null && pm=$p; done
n=$( (dpkg-query -f ".\n" -W 2>/dev/null || apk info 2>/dev/null) | wc -l)
if ls /lib/ld-musl* >/dev/null 2>&1; then libc=musl; else libc=glibc; fi
echo "shell=yes pkg-manager=$pm packages=$n libc=$libc"'
{ for i in ubuntu:24.04 debian:12-slim alpine:3.21 python:3.12 python:3.12-slim python:3.12-alpine; do
    echo "\$ docker run --rm $i sh -c '<probe>'"; docker run --rm "$i" sh -c "$probe" 2>&1 | tail -n1
  done
  echo "\$ docker run --rm --entrypoint sh gcr.io/distroless/python3-debian12 -c true"
  docker run --rm --entrypoint sh gcr.io/distroless/python3-debian12 -c true >/tmp/o 2>&1; rc=$?; head -n1 /tmp/o; echo "(exit $rc)"
  echo "\$ docker run --rm gcr.io/distroless/python3-debian12 -c 'import sys, platform; print(sys.version.split()[0], platform.libc_ver())'"
  docker run --rm gcr.io/distroless/python3-debian12 -c 'import sys, platform; print(sys.version.split()[0], platform.libc_ver())' 2>&1
  echo "\$ docker run --rm devcore-scratch   # FROM scratch + one static busybox binary"; docker run --rm devcore-scratch 2>&1
  echo "\$ docker run --rm --entrypoint sh devcore-scratch"; docker run --rm --entrypoint sh devcore-scratch 2>&1 | head -n1
} >"$out/02-contents.txt" 2>&1

# 3. The same Python on glibc and musl: which wheel pip would pick
pyq='import sys, sysconfig, platform; print(sys.version.split()[0], sysconfig.get_platform(), platform.libc_ver()[0] or "musl")'
{ for i in python:3.12-slim python:3.12-alpine; do
    echo "\$ docker run --rm $i python -c '<version, platform, libc>'"; docker run --rm "$i" python -c "$pyq" 2>&1
  done
  echo "\$ docker run --rm python:3.12-slim python -c 'from packaging import tags' (pip's vendored copy): first wheel tag"
  docker run --rm python:3.12-slim python -c 'from pip._vendor.packaging import tags; print(next(iter(tags.sys_tags())))' 2>&1
  echo "\$ docker run --rm python:3.12-alpine python -c '...': first wheel tag"
  docker run --rm python:3.12-alpine python -c 'from pip._vendor.packaging import tags; print(next(iter(tags.sys_tags())))' 2>&1
} >"$out/03-libc-wheels.txt" 2>&1

docker rmi -f devcore-scratch $EXTRA >/dev/null 2>&1; rm -rf $W
{ docker version --format 'engine={{.Server.Version}}'; uname -srm; date -u +%Y-%m-%dT%H:%M:%SZ; } >"$out/env.txt"
