#!/bin/sh
# Unit C3 (secrets leaking into images). Runs INSIDE the devcore-dind sandbox. The "secret" is a fake marker string.
set -u
out=/work/out-secrets; rm -rf "$out"; mkdir -p "$out"
W=/work/sec; rm -rf $W; mkdir -p $W
SECRET=FAKE-TOKEN-devcore-0000
docker pull -q alpine:3.21 >/dev/null
clean() { docker rmi -f devcore-sec-arg devcore-sec-rm devcore-sec-env devcore-sec-mount >/dev/null 2>&1; }
clean
echo "$SECRET" >$W/token.txt
printf 'API_TOKEN=%s\n' "$SECRET" >$W/.env
build() { # tag, dockerfile, extra build flags
  printf "$2" >$W/Dockerfile
  echo "\$ cat Dockerfile"; cat $W/Dockerfile
  echo "\$ docker build ${3:+$3 }-t $1 ."
  (cd $W && docker build -q $3 -t "$1" . 2>&1) | sed -E 's/sha256:([0-9a-f]{12})[0-9a-f]+/sha256:\1…/'
}
find_secret() { # tag
  echo "\$ docker history --no-trunc $1 | grep -c $SECRET"; docker history --no-trunc "$1" | grep -c "$SECRET"
  echo "\$ docker image inspect $1 | grep -c $SECRET"; docker image inspect "$1" | grep -c "$SECRET"
  docker save "$1" -o $W/img.tar; mkdir -p $W/x; tar xf $W/img.tar -C $W/x
  n=0; for b in $W/x/blobs/sha256/*; do if tar tzf "$b" >/dev/null 2>&1 && tar xzOf "$b" 2>/dev/null | grep -q "$SECRET"; then n=$((n+1)); fi; done
  echo "\$ docker save $1 | <search every layer for the token>"; echo "layers containing the token: $n"
  rm -rf $W/x $W/img.tar
}

# 1. Build argument
{ build devcore-sec-arg 'FROM alpine:3.21\nARG API_TOKEN\nRUN echo "configuring with token" && test -n "$API_TOKEN"\n' "--build-arg API_TOKEN=$SECRET"
  find_secret devcore-sec-arg
} >"$out/01-build-arg.txt" 2>&1

# 2. Copied in, then deleted
{ build devcore-sec-rm 'FROM alpine:3.21\nCOPY .env /app/.env\nRUN . /app/.env && echo "configured" && rm /app/.env\n' ""
  echo "\$ docker run --rm devcore-sec-rm ls -a /app"; docker run --rm devcore-sec-rm ls -a /app
  find_secret devcore-sec-rm
} >"$out/02-copy-then-rm.txt" 2>&1

# 3. ENV
{ build devcore-sec-env "FROM alpine:3.21\nENV API_TOKEN=$SECRET\n" ""
  find_secret devcore-sec-env
} >"$out/03-env.txt" 2>&1

# 4. BuildKit secret mount
{ build devcore-sec-mount 'FROM alpine:3.21\nRUN --mount=type=secret,id=api_token test "$(cat /run/secrets/api_token)" != "" && echo "secret was readable during this step"\n' "--secret id=api_token,src=token.txt"
  echo "\$ docker run --rm devcore-sec-mount ls /run/secrets"; docker run --rm devcore-sec-mount ls /run/secrets 2>&1
  find_secret devcore-sec-mount
} >"$out/04-secret-mount.txt" 2>&1

clean; rm -rf $W
{ docker version --format 'engine={{.Server.Version}}'; docker buildx version 2>/dev/null | cut -d' ' -f1-2; uname -srm; date -u +%Y-%m-%dT%H:%M:%SZ; } >"$out/env.txt"
