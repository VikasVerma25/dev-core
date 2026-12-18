#!/bin/sh
# Unit F1 (where container data lives). Runs INSIDE the devcore-dind sandbox. Only devcore-* volumes and s* containers.
set -u
out=/work/out-storage; rm -rf "$out"; mkdir -p "$out"
IMG=alpine:3.21
docker pull -q $IMG >/dev/null
clean() { docker rm -f -v s1 s2 s3 s4 s5 >/dev/null 2>&1; docker volume rm devcore-data devcore-seed >/dev/null 2>&1; docker rmi devcore-volimg >/dev/null 2>&1; rm -rf /work/bind; }
clean
run() { echo "\$ $*"; "$@" 2>&1; }

# 1. The writable layer: survives stop/start, gone with rm
{ echo "\$ docker run -d --name s1 $IMG sh -c 'echo order-42 > /data.txt; sleep 600'"
  docker run -d --name s1 $IMG sh -c 'echo order-42 > /data.txt; sleep 600' | cut -c1-12
  sleep 1
  run docker diff s1
  run docker stop -t 1 s1; run docker start s1
  run docker exec s1 cat /data.txt
  run docker rm -f s1
  run docker run --rm $IMG cat /data.txt
} >"$out/01-writable-layer.txt" 2>&1

# 2. A named volume outlives the container
{ run docker volume create devcore-data
  echo "\$ docker run --rm -v devcore-data:/data $IMG sh -c 'echo order-42 > /data/orders.txt'"
  docker run --rm -v devcore-data:/data $IMG sh -c 'echo order-42 > /data/orders.txt'
  echo "# that container is gone (--rm); a new one mounts the same volume:"
  run docker run --rm -v devcore-data:/data $IMG cat /data/orders.txt
  echo "\$ docker volume inspect -f '{{.Mountpoint}}' devcore-data"; docker volume inspect -f '{{.Mountpoint}}' devcore-data
} >"$out/02-named-volume.txt" 2>&1

# 3. An image with VOLUME creates anonymous volumes; plain rm leaves them behind
mkdir -p /work/volimg && printf 'FROM alpine:3.21\nRUN mkdir /seed && echo from-image > /seed/defaults.txt\nVOLUME /seed\n' >/work/volimg/Dockerfile
docker build -q -t devcore-volimg /work/volimg >/dev/null
{ echo "\$ cat Dockerfile"; cat /work/volimg/Dockerfile
  before=$(docker volume ls -q | wc -l)
  run docker run --name s2 devcore-volimg true
  anon=$(docker inspect -f '{{range .Mounts}}{{.Name}}{{end}}' s2)
  run docker rm s2
  after=$(docker volume ls -q | wc -l)
  echo "# volumes before: $before, after docker rm: $after (s2's anonymous volume is left behind)"
  run docker run --name s3 devcore-volimg true
  run docker rm -v s3
  echo "# after docker rm -v: $(docker volume ls -q | wc -l) (s3's volume was removed with it)"
} >"$out/03-anonymous.txt" 2>&1
docker volume rm "$anon" >/dev/null

# 4. An empty volume is filled from the image; a bind mount hides what was there
mkdir -p /work/bind
{ run docker run --rm -v devcore-seed:/seed devcore-volimg ls /seed
  echo "\$ ls /work/bind   # an empty host folder"; ls /work/bind; echo "(empty)"
  run docker run --rm -v /work/bind:/seed devcore-volimg ls /seed
  echo "(nothing listed: the bind mount hides the image's /seed)"
} >"$out/04-populate-vs-hide.txt" 2>&1

# 5. tmpfs lives in memory and disappears on stop
{ echo "\$ docker run -d --name s4 --tmpfs /scratch:size=8m $IMG sleep 600"
  docker run -d --name s4 --tmpfs /scratch:size=8m $IMG sleep 600 | cut -c1-12
  echo "\$ docker exec s4 sh -c 'echo tmp > /scratch/x; df -h /scratch | tail -1'"
  docker exec s4 sh -c 'echo tmp > /scratch/x; df -h /scratch | tail -1'
  run docker exec s4 ls /scratch
  run docker stop -t 1 s4; run docker start s4; sleep 1
  run docker exec s4 ls /scratch
  echo "(empty after restart)"
} >"$out/05-tmpfs.txt" 2>&1

clean
{ docker version --format 'engine={{.Server.Version}}'; docker info -f 'storage-driver={{.Driver}}'; uname -srm; date -u +%Y-%m-%dT%H:%M:%SZ; } >"$out/env.txt"
