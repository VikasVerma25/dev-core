#!/bin/sh
# Unit E2 (containers finding each other by name). Runs INSIDE the devcore-dind sandbox with the Tally fixture at /work/tally.
set -u
cd /work/tally
out=/work/out-dns; rm -rf "$out"; mkdir -p "$out"
cp Dockerfile.ordered Dockerfile
docker build -q -t tally . >/dev/null
IMG=alpine:3.21
docker pull -q $IMG >/dev/null
clean() { docker rm -f db api db2 >/dev/null 2>&1; docker network rm devcore-net devcore-other >/dev/null 2>&1; }
clean
ask() { echo "\$ docker run --rm ${1:+$1 }$IMG wget -qO- -T 2 http://$2/health"; docker run --rm $1 $IMG wget -qO- -T 2 "http://$2/health" 2>&1; echo; }

# 1. Default bridge: no names
docker run -d --name db tally >/dev/null; sleep 2
{ echo "# 'db' is a Tally container on the default bridge network"
  ask "" db:8000
  ip=$(docker inspect -f '{{.NetworkSettings.Networks.bridge.IPAddress}}' db)
  echo "# by IP ($ip) it works:"
  ask "" "$ip:8000"
} >"$out/01-default-bridge.txt" 2>&1
docker rm -f db >/dev/null

# 2. User-defined network: names work, via Docker's DNS server
docker network create devcore-net >/dev/null
docker run -d --name db --network devcore-net --network-alias postgres tally >/dev/null; sleep 2
{ echo "\$ docker network create devcore-net"
  echo "\$ docker run -d --name db --network devcore-net --network-alias postgres tally"
  ask "--network devcore-net" db:8000
  ask "--network devcore-net" postgres:8000
  echo "\$ docker run --rm --network devcore-net $IMG cat /etc/resolv.conf"
  docker run --rm --network devcore-net $IMG cat /etc/resolv.conf | grep -v '^#' | grep -v '^$'
  echo "\$ docker run --rm --network devcore-net $IMG nslookup db"
  docker run --rm --network devcore-net $IMG nslookup db 2>&1 | grep -v '^$'
} >"$out/02-user-network.txt" 2>&1

# 3. The name follows the container; the IP may not
{ echo "\$ docker inspect -f '{{.NetworkSettings.Networks.devcore-net.IPAddress}}' db"
  docker inspect -f '{{(index .NetworkSettings.Networks "devcore-net").IPAddress}}' db
  docker stop -t 1 db >/dev/null
  docker run -d --name db2 --network devcore-net tally >/dev/null   # takes the free address
  docker start db >/dev/null; sleep 2
  echo "# after: stop db, start another container on the network, start db again"
  echo "\$ docker inspect ... db"
  docker inspect -f '{{(index .NetworkSettings.Networks "devcore-net").IPAddress}}' db
  ask "--network devcore-net" db:8000
} >"$out/03-ip-changes.txt" 2>&1
docker rm -f db2 >/dev/null

# 4. Different networks are isolated; a container can join both
docker network create devcore-other >/dev/null
{ echo "\$ docker network create devcore-other"
  ask "--network devcore-other" db:8000
  ip=$(docker inspect -f '{{(index .NetworkSettings.Networks "devcore-net").IPAddress}}' db)
  echo "# even by IP ($ip):"
  ask "--network devcore-other" "$ip:8000"
  echo "\$ docker network connect devcore-other db"
  docker network connect devcore-other db; sleep 1
  ask "--network devcore-other" db:8000
} >"$out/04-isolation.txt" 2>&1

# 5. Startup race: the client starts before the name exists
docker rm -f db >/dev/null
{ echo "# 'db' does not exist yet"
  echo "\$ docker run --rm --network devcore-net tally python -c '<connect to db:8000>'"
  docker run --rm --network devcore-net tally python -c '
import urllib.request as u
try: u.urlopen("http://db:8000/health", timeout=2)
except Exception as e: print(type(e).__name__, e)'
} >"$out/05-name-missing.txt" 2>&1

clean
{ docker version --format 'engine={{.Server.Version}}'; uname -srm; date -u +%Y-%m-%dT%H:%M:%SZ; } >"$out/env.txt"
