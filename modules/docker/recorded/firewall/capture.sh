#!/bin/sh
# Unit E3 (published ports and the firewall). Runs INSIDE the devcore-dind sandbox, which has its own network
# namespace: every firewall rule below lives only there and is removed at the end. "The host" is the sandbox.
# The client is a container on a separate network, standing in for another machine that calls the host's address.
set -u
cd /work/tally
out=/work/out-firewall; rm -rf "$out"; mkdir -p "$out"
cp Dockerfile.ordered Dockerfile
docker build -q -t tally . >/dev/null
IMG=alpine:3.21
docker pull -q $IMG >/dev/null
RULES="INPUT -p tcp --dport 5432 -j DROP
DOCKER-USER -p tcp --dport 5432 -j DROP
DOCKER-USER -p tcp -m conntrack --ctorigdstport 5432 --ctdir ORIGINAL -j DROP"
clean() {
  echo "$RULES" | while read -r r; do iptables -D $r 2>/dev/null; done
  docker rm -f db api >/dev/null 2>&1; docker network rm devcore-out devcore-back >/dev/null 2>&1
}
trap clean EXIT
clean
HOSTIP=$(ip -4 -o addr show eth0 | awk '{print $4}' | cut -d/ -f1)
mask() { sed "s/$HOSTIP/<host-ip>/g"; }
docker network create devcore-out >/dev/null
call() { echo "\$ # from another machine: wget http://<host-ip>:$1/health"; docker run --rm --network devcore-out $IMG wget -qO- -T 3 "http://$HOSTIP:$1/health" 2>&1 | mask; echo; }
ipt() { echo "\$ iptables $*"; iptables "$@"; }

# 1. Published "database" port, and the rules Docker added for it
docker run -d --name db -p 5432:8000 tally >/dev/null; sleep 2
{ echo "\$ docker run -d --name db -p 5432:8000 tally   # stands in for a database"
  call 5432
  echo "\$ iptables -t nat -S DOCKER | grep 5432   # Docker rewrites the destination (DNAT)"
  iptables -t nat -S DOCKER | grep 5432 | sed 's/172\.[0-9.]*/<db-ip>/g'
  echo "\$ iptables -S FORWARD   # Docker's jumps; DOCKER-USER comes first"
  iptables -S FORWARD
} >"$out/01-published.txt" 2>&1

# 2. A host firewall rule in INPUT (where ufw-style rules live) does not stop it
{ ipt -I INPUT -p tcp --dport 5432 -j DROP
  call 5432
  ipt -D INPUT -p tcp --dport 5432 -j DROP
} >"$out/02-input-rule.txt" 2>&1

# 3. DOCKER-USER: matching the published port fails, matching the original port works
{ ipt -I DOCKER-USER -p tcp --dport 5432 -j DROP
  echo "# after DNAT the packet's port is the container port (8000), so this rule never matches"
  call 5432
  ipt -D DOCKER-USER -p tcp --dport 5432 -j DROP
  ipt -I DOCKER-USER -p tcp -m conntrack --ctorigdstport 5432 --ctdir ORIGINAL -j DROP
  call 5432
  ipt -D DOCKER-USER -p tcp -m conntrack --ctorigdstport 5432 --ctdir ORIGINAL -j DROP
} >"$out/03-docker-user.txt" 2>&1
docker rm -f db >/dev/null

# 4. Published on loopback only
docker run -d --name db -p 127.0.0.1:5432:8000 tally >/dev/null; sleep 2
{ echo "\$ docker run -d --name db -p 127.0.0.1:5432:8000 tally"
  call 5432
  echo "\$ wget -qO- http://127.0.0.1:5432/health   # on the host itself"; wget -qO- -T 3 http://127.0.0.1:5432/health 2>&1; echo
} >"$out/04-loopback.txt" 2>&1
docker rm -f db >/dev/null

# 5. Not published at all: the API reaches it over a private network
docker network create devcore-back >/dev/null
docker run -d --name db --network devcore-back tally >/dev/null; sleep 2
{ echo "\$ docker network create devcore-back"
  echo "\$ docker run -d --name db --network devcore-back tally   # no -p"
  call 5432
  echo "\$ docker run --rm --network devcore-back $IMG wget -qO- http://db:8000/health   # the API's view"
  docker run --rm --network devcore-back $IMG wget -qO- -T 3 http://db:8000/health 2>&1; echo
} >"$out/05-private-network.txt" 2>&1

clean
{ echo "# leftover test rules (should be empty):"; iptables -S | grep -E '5432' || true; } >>"$out/05-private-network.txt"
{ docker version --format 'engine={{.Server.Version}}'; iptables -V; uname -srm; date -u +%Y-%m-%dT%H:%M:%SZ; } >"$out/env.txt"
