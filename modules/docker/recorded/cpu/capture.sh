#!/bin/sh
# Unit G2 (CPU limits). Runs INSIDE the devcore-dind sandbox (Docker 29.10.2, cgroup v1). The sandbox itself is
# limited to 2 CPUs of quota (--cpus 2) on an 8-CPU host, so every test here stays within 2 busy workers.
set -u
out=/work/out-cpu; rm -rf "$out"; mkdir -p "$out"
IMG=python:3.12-slim
docker rm -f c1 >/dev/null 2>&1

# 1. What --cpus writes, and what the app can see
{ echo "\$ docker run --rm --cpus 0.5 $IMG sh -c 'cat /sys/fs/cgroup/cpu/cpu.cfs_quota_us /sys/fs/cgroup/cpu/cpu.cfs_period_us'"
  docker run --rm --cpus 0.5 $IMG sh -c 'cat /sys/fs/cgroup/cpu/cpu.cfs_quota_us /sys/fs/cgroup/cpu/cpu.cfs_period_us'
  for f in "" "--cpus 0.5" "--cpuset-cpus 0"; do
    echo "\$ docker run --rm ${f:+$f }$IMG python -c 'import os; print(os.cpu_count(), len(os.sched_getaffinity(0)))'   # nproc, then usable CPUs"
    docker run --rm $f $IMG sh -c 'printf "nproc=%s " "$(nproc)"; python -c "import os; print(\"os.cpu_count()=%d sched_getaffinity=%d\" % (os.cpu_count(), len(os.sched_getaffinity(0))))"'
  done
} >"$out/01-what-app-sees.txt" 2>&1

# 2. Bursty work: every second, 2 workers each need 60 ms of CPU (a request fan-out, a report page).
# Average use is 0.12 CPU. We time each burst and read the throttling counters.
BURST='import multiprocessing as mp, time
def work(_):
    t = time.process_time()
    while time.process_time() - t < 0.060: pass
if __name__ == "__main__":
    with mp.Pool(2) as pool:
        pool.map(work, range(2))                      # warm up the workers
        walls = []
        for _ in range(20):
            s = time.perf_counter(); pool.map(work, range(2)); walls.append((time.perf_counter() - s) * 1000)
            time.sleep(1)
    walls.sort()
    print("burst wall time ms: p50=%.0f p95=%.0f max=%.0f" % (walls[9], walls[18], walls[19]), flush=True)'
# The container idles after the bursts, so its cgroup counters can still be read.
bs() { # name, flags
  docker run -d --name c1 $2 $IMG python -c "$BURST
import time; time.sleep(30)" >/dev/null
  id=$(docker inspect -f '{{.Id}}' c1); cg=$(find /sys/fs/cgroup/cpu,cpuacct -maxdepth 4 -type d -name "$id" | head -n1)
  until docker logs c1 2>&1 | grep -q 'burst wall'; do sleep 1; done
  { echo "\$ docker run ${2:+$2 }$IMG python -c '<20 bursts: 2 workers x 60 ms CPU, 1 s apart>'"
    docker logs c1 2>&1
    echo "\$ cat <c1 cgroup>/cpu.stat   # cgroup v1: periods, throttled periods, throttled ns"; cat "$cg/cpu.stat"
    echo "\$ cat <c1 cgroup>/cpuacct.usage   # total CPU ns used"; cat "$cg/cpuacct.usage"
  } >"$out/$1.txt" 2>&1
  docker rm -f c1 >/dev/null
}
bs 02-burst-nolimit ""
bs 03-burst-cpus1 "--cpus 1"
bs 04-burst-cpus05 "--cpus 0.5"

# 3. docker stats shows low average use during the throttled run
docker run -d --name c1 --cpus 0.5 $IMG python -c "$BURST" >/dev/null; sleep 8
{ echo "\$ docker stats --no-stream --format '{{.Name}}  CPU {{.CPUPerc}}' c1   # during the --cpus 0.5 bursts"
  docker stats --no-stream --format '{{.Name}}  CPU {{.CPUPerc}}' c1
} >"$out/05-stats.txt" 2>&1
docker rm -f c1 >/dev/null

{ docker version --format 'engine={{.Server.Version}}'; uname -srm; echo "cgroup: v1; sandbox limited to --cpus 2 on an 8-CPU host"; date -u +%Y-%m-%dT%H:%M:%SZ; } >"$out/env.txt"
