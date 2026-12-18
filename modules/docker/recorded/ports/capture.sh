#!/bin/sh
# Unit E1 (reaching an app in a container). Runs INSIDE the devcore-dind sandbox with the Tally fixture at /work/tally.
# "The host" is the sandbox. Its own address is printed as <host-ip>; container addresses are Docker-internal.
set -u
cd /work/tally
out=/work/out-ports; rm -rf "$out"; mkdir -p "$out"
cp Dockerfile.ordered Dockerfile
docker build -q -t tally . >/dev/null
for n in a1 a2 a3 a4 a5 h1; do docker rm -f $n >/dev/null 2>&1; done
HOSTIP=$(ip -4 -o addr show eth0 | awk '{print $4}' | cut -d/ -f1)
mask() { sed "s/$HOSTIP/<host-ip>/g"; }
get() { { echo "\$ wget -qO- -T 2 $1"; wget -qO- -T 2 "$1" 2>&1; echo; } | mask; }

# 1. Running, but not published
docker run -d --name a1 tally >/dev/null; sleep 2
{ echo "\$ docker run -d --name a1 tally"
  echo "\$ docker port a1"; docker port a1; echo "(no output)"
  get http://localhost:8000/health
  cip=$(docker inspect -f '{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}' a1)
  echo "# the container's own address on the bridge network: $cip"
  get "http://$cip:8000/health"
} >"$out/01-not-published.txt" 2>&1

# 2. Published
docker run -d --name a2 -p 8000:8000 tally >/dev/null; sleep 2
{ echo "\$ docker run -d --name a2 -p 8000:8000 tally"
  echo "\$ docker port a2"; docker port a2
  get http://localhost:8000/health
  echo "\$ netstat -tlnp | grep ':8000 '   # who listens on the host"; netstat -tlnp 2>/dev/null | grep ':8000 ' | awk '{print $4, $NF}'
} >"$out/02-published.txt" 2>&1
docker rm -f a2 >/dev/null

# 3. Published, but the app listens on 127.0.0.1 inside the container (Flask's default for app.run())
docker run -d --name a3 -p 8001:8000 tally python -c 'from app import app; app.run(port=8000)' >/dev/null; sleep 2
{ echo "\$ docker run -d --name a3 -p 8001:8000 tally python -c 'from app import app; app.run(port=8000)'"
  echo "\$ docker logs a3 | grep Running"; docker logs a3 2>&1 | grep Running
  get http://localhost:8001/health
  echo "\$ docker exec a3 python -c 'import urllib.request as u; print(u.urlopen(\"http://localhost:8000/health\").read())'   # from inside"
  docker exec a3 python -c 'import urllib.request as u; print(u.urlopen("http://localhost:8000/health").read())'
} >"$out/03-listens-on-loopback.txt" 2>&1
docker rm -f a3 >/dev/null

# 4. EXPOSE alone, then -P
{ echo "\$ docker run -d --name a4 --expose 8000 tally   # same as EXPOSE 8000 in the Dockerfile"
  docker run -d --name a4 --expose 8000 tally >/dev/null; sleep 2
  echo "\$ docker port a4"; docker port a4; echo "(no output)"
  docker rm -f a4 >/dev/null
  echo "\$ docker run -d --name a4 --expose 8000 -P tally"
  docker run -d --name a4 --expose 8000 -P tally >/dev/null; sleep 2
  echo "\$ docker port a4"; docker port a4
  p=$(docker port a4 8000/tcp | head -n1 | sed 's/.*://')
  get "http://localhost:$p/health"
} >"$out/04-expose.txt" 2>&1
docker rm -f a4 >/dev/null

# 5. Published to loopback only
docker run -d --name a5 -p 127.0.0.1:8002:8000 tally >/dev/null; sleep 2
{ echo "\$ docker run -d --name a5 -p 127.0.0.1:8002:8000 tally"
  echo "\$ docker port a5"; docker port a5
  get http://127.0.0.1:8002/health
  echo "# the host's network address, the one other machines use (called from the host itself):"
  get "http://$HOSTIP:8002/health"
} >"$out/05-loopback-only.txt" 2>&1
docker rm -f a5 >/dev/null

# 6. "localhost" inside a container is the container
python_get='import sys, urllib.request as u
try: print(u.urlopen(sys.argv[1], timeout=2).read())
except Exception as e: print(type(e).__name__, e)'
docker rm -f h1 >/dev/null 2>&1; docker run -d --name h1 -p 8003:8000 tally >/dev/null; sleep 2
{ echo "# Tally is published on the host (port 8003); another container tries to reach it"
  echo "\$ docker run --rm tally python -c '<GET>' http://localhost:8003/health"
  docker run --rm tally python -c "$python_get" http://localhost:8003/health
  echo "\$ docker run --rm --add-host host.docker.internal:host-gateway tally python -c '<GET>' http://host.docker.internal:8003/health"
  docker run --rm --add-host host.docker.internal:host-gateway tally python -c "$python_get" http://host.docker.internal:8003/health
} >"$out/06-localhost-inside.txt" 2>&1
docker rm -f a1 h1 >/dev/null

{ docker version --format 'engine={{.Server.Version}}'; uname -srm; date -u +%Y-%m-%dT%H:%M:%SZ; } >"$out/env.txt"
