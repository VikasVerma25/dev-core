#!/bin/sh
# Unit F2 (permission denied on mounts). Runs INSIDE the devcore-dind sandbox. "The host" is the sandbox.
set -u
out=/work/out-permissions; rm -rf "$out"; mkdir -p "$out"
IMG=alpine:3.21
docker pull -q $IMG >/dev/null
H=/work/host
clean() { docker rm -f p1 >/dev/null 2>&1; docker volume rm devcore-perm >/dev/null 2>&1; docker rmi devcore-worker >/dev/null 2>&1; rm -rf $H; }
clean
mkdir -p /work/worker && cat >/work/worker/Dockerfile <<'EOF'
FROM alpine:3.21
RUN adduser -D -u 1000 worker && mkdir /data && chown worker:worker /data
USER worker
EOF
docker build -q -t devcore-worker /work/worker >/dev/null
w() { echo "\$ docker run --rm $1 sh -c '$2'"; docker run --rm $1 sh -c "$2" 2>&1; echo "(exit $?)"; }

# 1. Non-root app, root-owned host folder
mkdir -p $H/reports
{ echo "\$ cat Dockerfile"; cat /work/worker/Dockerfile
  echo "\$ ls -ldn /work/host/reports   # on the host: owned by uid 0, mode 755"; ls -ldn $H/reports | awk '{print $1, $3, $4, $NF}'
  w "-v $H/reports:/data devcore-worker" 'id; touch /data/report.csv'
} >"$out/01-denied.txt" 2>&1

# 2. The kernel compares numbers, not names
{ echo "# inside the container, the same folder:"
  w "-v $H/reports:/data devcore-worker" 'ls -ldn /data; ls -ld /data'
} >"$out/02-numbers.txt" 2>&1

# 3. Fixes: chown to the container's uid, or run as the host user's uid
{ echo "\$ chown 1000:1000 /work/host/reports   # on the host"; chown 1000:1000 $H/reports
  w "-v $H/reports:/data devcore-worker" 'touch /data/report.csv && ls -ln /data'
  chown 0:0 $H/reports; rm -f $H/reports/*
  echo "\$ chown 0:0 /work/host/reports   # back to root-owned"
  echo "# or run the container as the folder's owner (here root; on a laptop usually \$(id -u):\$(id -g)):"
  w "--user 0:0 -v $H/reports:/data devcore-worker" 'touch /data/report.csv && ls -ln /data'
} >"$out/03-fixes.txt" 2>&1

# 4. Files written by a root container are root-owned on the host
mkdir -p $H/out
{ w "-v $H/out:/out $IMG" 'echo x > /out/made-by-root.txt'
  echo "\$ ls -ln /work/host/out   # on the host"; ls -ln $H/out | tail -n +2 | awk '{print $1, $3, $4, $NF}'
} >"$out/04-root-files.txt" 2>&1

# 5. A named volume takes its ownership from the image's directory on first use
{ w "-v devcore-perm:/data devcore-worker" 'ls -ldn /data; touch /data/ok && echo written'
} >"$out/05-volume-ownership.txt" 2>&1

# 6. Read-only mount
{ w "-v $H/reports:/data:ro --user 0:0 devcore-worker" 'touch /data/x'
} >"$out/06-read-only.txt" 2>&1

clean
{ docker version --format 'engine={{.Server.Version}}'; docker info -f 'security={{.SecurityOptions}}'; uname -srm; date -u +%Y-%m-%dT%H:%M:%SZ; } >"$out/env.txt"
