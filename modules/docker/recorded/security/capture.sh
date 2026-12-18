#!/bin/sh
# Unit H1 (container isolation, docker.sock, capabilities). Runs INSIDE the devcore-dind sandbox: the docker.sock used
# here is the SANDBOX's own daemon, so "the host" below is the sandbox, never the capture host.
set -u
out=/work/out-security; rm -rf "$out"; mkdir -p "$out"
IMG=alpine:3.21
docker pull -q $IMG >/dev/null
clean() { docker rm -f mon devcore-victim >/dev/null 2>&1; rm -f /work/marker.txt; }
clean
echo "sandbox-host-file" >/work/marker.txt
docker run -d --name devcore-victim $IMG sleep 600 >/dev/null
cmd() { echo "\$ $1"; sh -c "$1" 2>&1; echo "(exit $?)"; }

# 1. A "monitoring" container with the Docker socket
DOCKERCLI=$(command -v docker)
{ echo "# the monitoring container gets the Docker socket (and a docker CLI binary) mounted"
  cmd "docker run --rm -v /var/run/docker.sock:/var/run/docker.sock -v $DOCKERCLI:/usr/bin/docker:ro $IMG docker ps --format '{{.Names}}'"
  echo "# ...and asks the daemon to start a new container that mounts the host's root filesystem"
  cmd "docker run --rm -v /var/run/docker.sock:/var/run/docker.sock -v $DOCKERCLI:/usr/bin/docker:ro $IMG docker run --rm -v /:/host $IMG cat /host/work/marker.txt"
  cmd "docker run --rm -v /var/run/docker.sock:/var/run/docker.sock -v $DOCKERCLI:/usr/bin/docker:ro $IMG docker stop -t 1 devcore-victim"
  docker start devcore-victim >/dev/null
  echo "# the same with the socket mounted read-only (:ro)"
  cmd "docker run --rm -v /var/run/docker.sock:/var/run/docker.sock:ro -v $DOCKERCLI:/usr/bin/docker:ro $IMG docker stop -t 1 devcore-victim"
} >"$out/01-docker-sock.txt" 2>&1

# 2. Capabilities: default, dropped, privileged
caps='grep -E "^Cap(Eff|Bnd)" /proc/self/status'
{ cmd "docker run --rm $IMG sh -c '$caps'"
  cmd "docker run --rm --cap-drop ALL $IMG sh -c '$caps'"
  cmd "docker run --rm --privileged $IMG sh -c '$caps'"
} >"$out/02-capabilities.txt" 2>&1

# 3. What root in a default container cannot do
{ cmd "docker run --rm $IMG sh -c 'id -u; mount -t tmpfs none /mnt'"
  cmd "docker run --rm $IMG sh -c 'ip link add dummy0 type dummy'"
  cmd "docker run --rm --privileged $IMG sh -c 'mount -t tmpfs none /mnt && echo mounted'"
} >"$out/03-root-limits.txt" 2>&1

# 4. A hardened run: non-root, no capabilities, read-only root filesystem, no privilege escalation
H="--user 10001:10001 --cap-drop ALL --read-only --tmpfs /tmp --security-opt no-new-privileges"
{ cmd "docker run --rm $H $IMG sh -c 'id; echo ok > /tmp/scratch && echo tmp-writable; touch /etc/x'"
  cmd "docker inspect -f '{{.HostConfig.SecurityOpt}}' devcore-victim"
  echo "\$ docker info --format '{{.SecurityOptions}}'"; docker info --format '{{.SecurityOptions}}'
} >"$out/04-hardened.txt" 2>&1

clean
{ docker version --format 'engine={{.Server.Version}}'; uname -srm; date -u +%Y-%m-%dT%H:%M:%SZ; } >"$out/env.txt"
