#!/bin/sh
# Unit B1 (a container is a process). Runs INSIDE the devcore-dind sandbox with the Tally fixture at /work/tally.
# "Host" below means the Docker host of these runs: the sandbox, which is itself a container on the capture host.
set -u
cd /work/tally
out=/work/out-process; rm -rf "$out"; mkdir -p "$out"
cp Dockerfile.ordered Dockerfile
docker build -q -t tally . >/dev/null
docker rm -f api >/dev/null 2>&1
r() { name=$1; shift; { echo "\$ $*"; "$@" 2>&1; } >"$out/$name.txt"; }
# list processes from /proc (the slim image has no ps): PID and command line
PROCS='for p in /proc/[0-9]*; do printf "%s\t%s\n" "${p#/proc/}" "$(tr "\0" " " < $p/cmdline)"; done'

r 01-run docker run -d --name api -m 256m tally
sleep 2
hostpid=$(docker inspect -f '{{.State.Pid}}' api)

{ echo "\$ docker inspect -f '{{.State.Pid}}' api"; echo "$hostpid"
  echo "\$ ps -o pid,ppid,user,args   # on the host, filtered to the shim and Tally"
  ps -o pid,ppid,user,args | awk -v p="$hostpid" 'NR==1 || $1==p || (/containerd-shim/ && !/awk/)'
} >"$out/02-host-view.txt" 2>&1

{ echo "\$ docker exec api sh -c '<list /proc>'   # inside the container: PID and command"
  docker exec api sh -c "$PROCS"
} >"$out/03-container-view.txt" 2>&1

{ echo "\$ ls -l /proc/$hostpid/ns   # Tally's namespaces, read on the host"
  for n in cgroup ipc mnt net pid uts user; do echo "$n -> $(readlink /proc/$hostpid/ns/$n)"; done
  echo "\$ ls -l /proc/self/ns   # a host shell's namespaces"
  for n in cgroup ipc mnt net pid uts user; do echo "$n -> $(readlink /proc/self/ns/$n)"; done
} >"$out/04-namespaces.txt" 2>&1

{ echo "\$ uname -r   # host"; uname -r
  echo "\$ docker exec api uname -r"; docker exec api uname -r
  echo "\$ hostname   # host"; hostname
  echo "\$ docker exec api hostname"; docker exec api hostname
} >"$out/05-kernel-hostname.txt" 2>&1

{ echo "\$ cat /proc/$hostpid/cgroup   # on the host"; cat /proc/$hostpid/cgroup
  # the sandbox mounts only its own part of the cgroup tree, so find the container's directory by id
  cg=$(find /sys/fs/cgroup/memory -type d -name "$(docker inspect -f '{{.Id}}' api)" | head -n1)
  echo "\$ cat $cg/memory.limit_in_bytes   # -m 256m"; cat "$cg/memory.limit_in_bytes"
} >"$out/06-cgroup.txt" 2>&1

{ echo "\$ kill -STOP $hostpid   # pause Tally from the host, like any process"; kill -STOP "$hostpid"
  echo "\$ grep State /proc/$hostpid/status"; grep State "/proc/$hostpid/status"
  echo "\$ kill -CONT $hostpid"; kill -CONT "$hostpid"
  echo "\$ grep State /proc/$hostpid/status"; grep State "/proc/$hostpid/status"
} >"$out/07-host-signal.txt" 2>&1

docker rm -f api >/dev/null

# Namespace toggles: share one namespace with the host, look at what the container then sees.
# view.sh lists processes (its own sh/cut helpers show up too), the hostname and the network interfaces.
cat >/work/view.sh <<'VIEW'
echo "processes:"; for p in /proc/[0-9]*; do printf "  %s\t%s\n" "${p#/proc/}" "$(tr "\0" " " < $p/cmdline 2>/dev/null)"; done | cut -c1-80
echo "hostname: $(hostname)"
echo "network interfaces: $(ls /sys/class/net | tr "\n" " ")"
echo "namespaces: $(for n in pid net uts; do printf "%s " "$(readlink /proc/self/ns/$n)"; done)"
VIEW
v() { # name, flag (or "none")
  f=$2; [ "$f" = none ] && f=
  { echo "\$ docker run --rm ${f:+$f }-v /work/view.sh:/view.sh:ro python:3.12-slim sh /view.sh"
    docker run --rm $f -v /work/view.sh:/view.sh:ro python:3.12-slim sh /view.sh
  } >"$out/$1.txt" 2>&1
}
v 08-ns-default none
v 09-ns-pid-host --pid=host
v 10-ns-net-host --network=host
v 11-ns-uts-host --uts=host
{ echo "\$ sh /work/view.sh   # on the host, for comparison"; sh /work/view.sh; } >"$out/12-host-reference.txt" 2>&1

# With --pid=host, a container (root, default capabilities) can signal a host process: our own sleep.
sleep 300 & victim=$!
{ echo "# on the host: sleep 300 is running as PID $victim"
  echo "\$ docker run --rm --pid=host python:3.12-slim sh -c \"kill -STOP $victim\""
  docker run --rm --pid=host python:3.12-slim sh -c "kill -STOP $victim"; echo "exit code: $?"
  echo "\$ grep State /proc/$victim/status   # on the host"; grep State "/proc/$victim/status"
} >"$out/13-pid-host-signal.txt" 2>&1
kill -KILL "$victim"

{ docker version --format 'engine={{.Server.Version}}'; uname -srm
  echo "cgroup: $(stat -fc %T /sys/fs/cgroup)"; date -u +%Y-%m-%dT%H:%M:%SZ; } >"$out/env.txt"
