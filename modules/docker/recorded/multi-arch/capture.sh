#!/bin/sh
# Unit C4 (exec format error, multi-platform images). Runs INSIDE the devcore-dind sandbox (x86_64, no emulation
# registered; this script must NOT install binfmt/QEMU handlers, which would change the shared host kernel's config).
set -u
out=/work/out-multi-arch; rm -rf "$out"; mkdir -p "$out"
W=/work/arch; rm -rf $W; mkdir -p $W
REG=localhost:5099
clean() { docker rm -fv devcore-registry >/dev/null 2>&1; docker rmi -f devcore-arm-run devcore-arm-copy $REG/tally-multi:1 >/dev/null 2>&1; }
clean
docker pull -q alpine:3.21 >/dev/null
short() { sed -E 's/sha256:([0-9a-f]{12})[0-9a-f]{52}/sha256:\1…/g'; }
run() { echo "\$ $*"; "$@" 2>&1 | short; echo "(exit $?)"; }
ex() { echo "\$ $*"; "$@" >/tmp/o 2>&1; rc=$?; short </tmp/o; echo "(exit $rc)"; }

# 1. One tag, several platforms
{ echo "\$ uname -m   # this machine"; uname -m
  echo "\$ docker buildx imagetools inspect alpine:3.21 | grep Platform"
  docker buildx imagetools inspect alpine:3.21 | grep 'Platform:' | sed 's/^ *//'
  ex docker run --rm alpine:3.21 uname -m
} >"$out/01-platforms.txt" 2>&1

# 2. Forcing another platform without emulation
{ ex docker run --rm --platform linux/arm64 alpine:3.21 uname -m
  echo "\$ docker image inspect -f '{{.Architecture}}' alpine:3.21"
  docker image inspect -f '{{.Architecture}}' alpine:3.21
} >"$out/02-exec-format.txt" 2>&1

# 3. Building for arm64: RUN steps need to execute arm64 programs
printf 'FROM alpine:3.21\nRUN echo built > /built.txt\n' >$W/Dockerfile.run
printf 'FROM alpine:3.21\nCOPY hello.txt /hello.txt\nCMD ["cat", "/hello.txt"]\n' >$W/Dockerfile.copy
echo "hello from tally" >$W/hello.txt
{ echo "\$ cat Dockerfile.run"; cat $W/Dockerfile.run
  echo "\$ docker build --platform linux/arm64 -f Dockerfile.run -t devcore-arm-run ."
  (cd $W && docker build --progress plain --platform linux/arm64 -f Dockerfile.run -t devcore-arm-run . 2>&1) | grep -E 'exec format|ERROR' | head -n 3; echo "(exit: build failed)"
  echo "\$ cat Dockerfile.copy"; cat $W/Dockerfile.copy
  echo "\$ docker build --platform linux/arm64 -f Dockerfile.copy -t devcore-arm-copy ."
  (cd $W && docker build -q --platform linux/arm64 -f Dockerfile.copy -t devcore-arm-copy . 2>&1) | short
  echo "\$ docker image inspect -f '{{.Os}}/{{.Architecture}}' devcore-arm-copy"; docker image inspect -f '{{.Os}}/{{.Architecture}}' devcore-arm-copy
  ex docker run --rm devcore-arm-copy
} >"$out/03-cross-build.txt" 2>&1

# 4. A multi-platform image: one name, the engine picks the matching variant
docker run -d --name devcore-registry -p 127.0.0.1:5099:5000 --memory 128m registry:2 >/dev/null; sleep 2
{ echo "\$ docker buildx build --platform linux/amd64,linux/arm64 -f Dockerfile.copy -t $REG/tally-multi:1 --push ."
  (cd $W && docker buildx build -q --platform linux/amd64,linux/arm64 -f Dockerfile.copy -t $REG/tally-multi:1 --push . 2>&1) | short | tail -n 2
  echo "\$ docker buildx imagetools inspect $REG/tally-multi:1 | grep Platform"
  docker buildx imagetools inspect $REG/tally-multi:1 | grep 'Platform:' | sed 's/^ *//'
  ex docker run --rm $REG/tally-multi:1
} >"$out/04-multi-platform.txt" 2>&1

clean; rm -rf $W /tmp/o
{ docker version --format 'engine={{.Server.Version}}'; docker info -f 'storage={{.DriverStatus}}' | cut -c1-80; uname -srm; echo "binfmt handlers: $(ls /proc/sys/fs/binfmt_misc 2>/dev/null | wc -l)"; date -u +%Y-%m-%dT%H:%M:%SZ; } >"$out/env.txt"
