# Docker module — D0 research notes

Accessed 2026-12-18. Source ids → `sources.yaml`. Lab runs come from **two environments** on the same capture host;
every lab claim names its source id, and the id says which environment it came from:

| Env | Source ids | Engine | Details | Used for |
|---|---|---|---|---|
| **Host engine** | `lab-host-*` | Docker **19.03.11** / API 1.40, legacy builder | runc 1.1.1, containerd 1.6.4, kernel 5.15, **cgroup v1**, overlay2, json-file, live-restore off | D0 research only: early PID 1 / stop timings, exit codes, OOM, CPU counts (this file's "Lab" lines unless marked otherwise) |
| **Sandbox** | `lab-dind29-*` | Docker **29.10.2**, buildx 0.39.1, BuildKit | `docker:29-dind` container `devcore-dind` (4 GB, 2 CPUs), containerd snapshotter, kernel 5.15 (shared), **cgroup v1** | Everything shown to learners: `recorded/orientation/`, `recorded/build-cache/`, `recorded/pid1/`, `recorded/process/`, `recorded/run-trace/`, `recorded/restarts/`, `recorded/logs/`, `recorded/memory/`, `recorded/cpu/`, `recorded/ports/`, `recorded/dns/`, `recorded/firewall/`, `recorded/storage/`, `recorded/permissions/`, `recorded/crlf/`, `recorded/image-anatomy/`, `recorded/secrets/`, `recorded/multi-arch/`, `recorded/security/`, `recorded/base-images/`, `recorded/compose-startup/`, `recorded/production/`, `recorded/why/` (each has its own `env.txt` or capture script) |

Units show only `lab-dind29-*` recordings. A `lab-host-*` result is used in a unit only if a 29.10.2 run agreed with it,
or it is labelled "Docker 19.03".
Lab images were pulled for the runs and removed afterwards; only `devcore-*` containers were created, all removed.

## Summary of verdicts

| # | Claim | Verdict |
|---|---|---|
| M1 | Container = host process with namespaces/cgroups, not a VM | confirmed + nuance (Desktop runs a VM) |
| M2 | Deleting in a later layer doesn't shrink the image | confirmed |
| M3 | First cache miss invalidates every later step | confirmed + nuance (BuildKit stages) |
| M4 | `RUN apt-get update` cached by command string | confirmed |
| M5 | `latest` is just the default, mutable tag | confirmed |
| M6 | Secret removed later still in earlier layer/history | confirmed |
| M7 | `docker stop`: SIGTERM, 10 s, SIGKILL | nuanced (Windows 30 s; configurable signal) |
| M8 | Shell form may leave `sh` as PID 1 | **corrected** (image-dependent; exec form alone is not enough) |
| M9 | Restarting hides the cause | n/a — practice guidance, no factual claim to source |
| M10 | `EXPOSE` doesn't publish | confirmed + nuance (`-P`) |
| M11 | `localhost` = container's own netns | confirmed + nuance (`--network host`) |
| M12 | Name resolution only on user-defined networks | confirmed + nuance (`--link`, Compose) |
| M13 | Published ports bypass ufw | confirmed + nuance (firewalld zone, DOCKER-USER, nftables) |
| M14 | Data lost on remove, not stop; volumes survive | confirmed (stop-persistence: lab, not docs) |
| M15 | Container root = host UID 0 unless userns/rootless | **nuanced** (same UID, reduced capabilities) |
| M16 | Memory limit → kernel kills at the limit | **nuanced** (reclaim first; any process; OOMKilled semantics) |
| M17 | `--cpus` is time quota; runtimes read host CPU count | nuanced (Go ≥1.25 aware; musl vs glibc) |
| M18 | `depends_on` = start order unless `service_healthy` | confirmed + nuance (3 conditions, `restart`) |
| M19 | Alpine trade-offs (musl) | nuanced (musllinux wheels now common) |
| ⚠ | see §B (build, runtime, network, resources, images, versions) | mostly confirmed; 6 unconfirmed |

## Corrections the plan files need

1. **M8 truth (stages §0.2, topics D1/line 197).** Replace with: *"Signals reach your app only if it is PID 1 **and** installs a SIGTERM handler, or an init (`--init`/tini) forwards them. Whether shell form leaves `sh` as PID 1 depends on the image's `/bin/sh`: Debian/Ubuntu (dash) keep `sh` as PID 1; Alpine (busybox ash) and `bash -c` exec the last command."* Lab: exec-form `sleep`, `bash -c`, and `python` without a handler all took ~10.5 s and exited 137.
2. **M7 truth:** "SIGTERM (or the image's `STOPSIGNAL` / `--stop-signal`), wait the stop timeout (daemon default 10 s Linux, 30 s Windows containers; `--stop-timeout`, `-t`), then SIGKILL."
3. **M15 truth:** "Same UID 0 as the host (no user namespace by default) but with a reduced capability allowlist; mounts, `docker.sock`, `--privileged` or added capabilities give real-root reach. The `docker` group is root-equivalent."
4. **M16 truth:** "At `memory.max` the kernel first reclaims (page cache is charged and reclaimable), then OOM-kills a process **in the cgroup** — not necessarily PID 1. `OOMKilled` = some process in the container was OOM-killed since last start; exit 137 only if PID 1 died."
5. **M17 truth:** add "Go ≥ 1.25 respects the cgroup CPU limit; Python's `os.cpu_count()`/`process_cpu_count()` don't (affinity only)." Python example in topics G2 is correct but should name `process_cpu_count()` (3.13+) too.
6. **M13 truth:** add firewalld: Docker docs say published ports bypass **ufw and firewalld** rules; mitigation is `DOCKER-USER` (iptables backend) or binding to `127.0.0.1`. The nftables backend (29.0+, experimental) has **no** `DOCKER-USER` chain.
7. **M18 truth:** "…unless `condition: service_healthy` (needs a `healthcheck`) or `service_completed_successfully`."
8. **Error index (§0.3):** `exec /entrypoint.sh: no such file or directory` gave **exit 1**, not 127, in the lab (runc 1.1.1) — do not group it with 127. `toomanyrequests` is the OCI `TOOMANYREQUESTS` code; Docker Hub body reads "You have reached your pull rate limit." Exit 139 = 128+SIGSEGV (convention, not a Docker-documented code).
9. **D0 capture environment:** The capture host is cgroup v1, legacy builder default (19.03 < 23.0), no containerd image store, no nftables. C1 build-cache output, G1/G2 cgroup files (`memory.max`, `cpu.max`, `memory.events`, `cpu.stat`) and multi-platform labs must come from a current Engine (29.x) sandbox or docs, or be labelled "Docker 19.03 / cgroup v1". cgroup v1 is deprecated since 29.0. **Done:** the C1, A0 and D1 recordings now come from the 29.10.2 sandbox (`lab-dind29-*`).
10. **Topics C1 (line 151):** cache key for COPY/ADD = checksum of file contents **and metadata** (e.g. permissions), mtime excluded — wording "content checksums" should add "+ metadata".
11. **Topics line 169 (CI cache):** `registry`/`local`/`gha`/`inline` work with the default `docker` driver **only with the containerd image store**; otherwise use a `docker-container` builder. `s3`/`azblob` always need a non-default driver.

## Claims left unconfirmed

- Whether `RUN --mount=type=cache` contents are exported by `--cache-to` (docs opened don't say).
- Docker Desktop version where BuildKit became default; Desktop version where containerd store became default.
- Engine version since which remote hosts are blocked from direct routing to container IPs by default (docs state the behaviour, not the version).
- JVM container-awareness (JDK-8146115 page returned 403); Node `os.availableParallelism()` and cgroup quota.
- Exact wording of: `permission denied … docker.sock`, `port is already allocated`, `bind: address already in use`, `Cannot connect to the Docker daemon`, `could not resolve host`, `no space left on device` (not looked up or reproduced this round — record in D5/D6 labs).
- Upstream moby PR number/release for the OOMKilled semantic change (seen only via a third-party mirror; direct fetch failed).
- Alpine/musl runtime differences beyond wheels (DNS resolver behaviour, performance) — no source opened.

---

## A. Misconceptions

### M1 — container vs VM
- **Verdict:** confirmed + nuance.
- **Accurate:** A namespace makes a global resource appear private to processes inside it (types: cgroup, IPC, network, mount, PID, time, user, UTS); containers are host-kernel processes in such namespaces, limited by cgroups. **Nuance:** Docker Desktop (Windows/macOS) runs Linux containers inside a VM (WSL 2 or Hyper-V on Windows; "all Windows accounts use the same VM to build and run containers") — so "is it a VM?" has a platform-specific answer.
- **Sources:** man-namespaces, kernel-cgroup-v2, docker-desktop-windows-install.

### M2 — deleting in a later layer
- **Verdict:** confirmed.
- **Accurate:** Overlay deletes create a whiteout (char device 0/0) or opaque dir in the upper layer; the lower layer is unchanged, so bytes stay in the image. Fixes: delete in the same `RUN`, or multi-stage builds.
- **Sources:** kernel-overlayfs, docker-overlay2, docker-build-best-practices.

### M3 — cache cascade
- **Verdict:** confirmed + nuance.
- **Accurate:** A changed step rebuilds all following steps; order expensive/rarely-changing steps first (copy manifests, install deps, then copy source). **Nuance:** with BuildKit, steps in independent stages don't cascade, and unused stages are skipped.
- **Sources:** docker-cache-optimize, docker-build-best-practices, docker-buildkit.

### M4 — `apt-get update` cached
- **Verdict:** confirmed.
- **Accurate:** "Aside from the ADD and COPY commands, cache checking doesn't look at the files…; just the command string itself is used." RUN cache isn't invalidated between builds automatically. Best practice: `apt-get update && apt-get install` in the same `RUN`; or `--no-cache` / `--no-cache-filter`.
- **Sources:** docker-build-cache-invalidation, docker-build-best-practices.

### M5 — `latest`
- **Verdict:** confirmed.
- **Accurate:** "If no tag is provided, Docker defaults to `latest`." Tags are mutable; pin by digest for reproducibility.
- **Sources:** docker-cli-image-tag, docker-build-best-practices.

### M6 — secrets in layers/history
- **Verdict:** confirmed.
- **Accurate:** Build args and env "persist in the final image"; build args appear in `docker history`. Use `RUN --mount=type=secret,id=…` (file at `/run/secrets/<id>` by default, or `env=`), passed with `docker build --secret id=…,src=…|env=…`. Secret contents are not part of the cache key — changing a secret does **not** invalidate the cache.
- **Sources:** dockerfile-reference, docker-build-secrets, docker-build-cache-invalidation.

### M7 — `docker stop`
- **Verdict:** nuanced.
- **Accurate:** Sends the configured stop signal (default SIGTERM; `STOPSIGNAL`, `--stop-signal`, or `docker stop -s`), waits the timeout (daemon default **10 s Linux, 30 s Windows containers**; `--stop-timeout`, `docker stop -t`, `-1` = wait forever), then SIGKILL.
- **Lab:** non-handling PID 1 → stop took 10.5–11.4 s, exit 137.
- **Sources:** docker-cli-stop, docker-cli-run, dockerfile-reference, lab-host-stop.

### M8 — shell form and SIGTERM
- **Verdict:** **corrected.**
- **Docs:** shell-form ENTRYPOINT runs "as a subcommand of `/bin/sh -c`, which does not pass signals… will not be the container's PID 1". This is the general rule; in practice it depends on `/bin/sh`.
- **Debian dash:** Debian disables the upstream `sh -c` → exec optimization (patch 0004 in dash 0.5.12-12; backed out in 0.5.7-2, 2011, never re-enabled).
- **Lab (PID 1 = `/proc/1/comm`), `sh -c "sleep 30"` and `sh -c "echo; sleep 30"`:**

  | Image | /bin/sh | PID 1 |
  |---|---|---|
  | alpine:3.21 | busybox 1.37.0 | `sleep` (both forms) |
  | debian:bookworm-slim | dash 0.5.12-2 | `sh` |
  | debian:trixie-slim | dash 0.5.12-12 | `sh` |
  | ubuntu:24.04 | dash 0.5.12-6ubuntu5 | `sh` |
  | python:3.10.6 (Debian) | dash | `sh` |
  | debian + `bash -c` | bash 5.2.15 | `sleep` (both forms) |

- **Bigger trap:** being PID 1 is not enough. Kernel: only signals for which init has installed a handler are delivered to a namespace's init (SIGKILL/SIGSTOP from an ancestor namespace are forced). Lab: exec-form `sleep 60` and `python -c time.sleep(60)` as PID 1 ignored SIGTERM → 10 s → 137. With `--init` (docker-init = tini): 0.46 s, exit 143, for both exec and shell form.
- **Bonus lab:** `sh -c 'kill -SEGV $$'` as PID 1 on Alpine exited **0** — the SIGSEGV was ignored by PID 1. Same command in a child shell → 139.
- **Sources:** dockerfile-reference, docker-build-best-practices (use `exec` in entrypoint scripts), debian-dash-patches, debian-dash-changelog, man-dash, man-pid-namespaces, docker-cli-run, docker-multi-service, lab-host-shell-pid1, lab-host-stop.

### M9 — restarting fixes it
- **Verdict:** n/a (operational guidance). Fine to teach as judgment; nothing to source.

### M10 — `EXPOSE`
- **Verdict:** confirmed + nuance.
- **Accurate:** "The EXPOSE instruction doesn't actually publish the port"; it's documentation (stored as `ExposedPorts` in image config). `-p` publishes. **Nuance:** `-P` publishes *all exposed ports* to random host ports, so EXPOSE does affect `-P`.
- **Sources:** dockerfile-reference, docker-containers-run, oci-image-config.

### M11 — `localhost`
- **Verdict:** confirmed + nuance.
- **Accurate:** A network namespace isolates devices, IP stacks, routing tables, firewall rules and port numbers; `localhost` in a bridge-networked container is its own loopback. `--dns=127.0.0.1` likewise refers to the container's loopback. **Nuance:** with `--network host` the container shares the host's namespace, so localhost is shared (on Docker Desktop, the container can't bind host IPs).
- **Sources:** man-network-namespaces, docker-network-overview, docker-network-host.

### M12 — name resolution
- **Verdict:** confirmed + nuance.
- **Accurate:** User-defined networks: containers resolve each other by name/alias through the embedded DNS server at **127.0.0.11** (forwards external lookups to the host's DNS). Default bridge: containers get a copy of the host `/etc/resolv.conf`, reach each other by IP only, unless legacy `--link`. Default `bridge` is "a legacy detail… not recommended for production". **Nuance:** Compose works "by name" because it creates a user-defined network (Compose behaviour itself not opened this round).
- **Sources:** docker-network-bridge, docker-network-overview.

### M13 — firewall
- **Verdict:** confirmed + nuance. ⚠ resolved.
- **Accurate:** Docker docs: "when you expose container ports using Docker, these ports bypass your firewall rules" (ufw **or firewalld**). Reason: Docker routes in the `nat` table before ufw's `INPUT`/`OUTPUT` chains. Ports publish to `0.0.0.0` and `[::]` by default — "Publishing container ports is insecure by default." Mitigations: `-p 127.0.0.1:…`, daemon/network default host binding (`com.docker.network.bridge.host_binding_ipv4`), rules in `DOCKER-USER` (iptables backend). With firewalld, Docker creates a `docker` zone (target ACCEPT) and a `docker-forwarding` policy.
- **Version notes:** Docker supports only `iptables-nft` and `iptables-legacy`; rules written directly with `nft` are not supported (iptables backend). nftables backend: **experimental since Engine 29.0.0**, opt-in via `firewall-backend: nftables`; no `DOCKER-USER` chain; not in Swarm mode; you must enable IP forwarding yourself. Since 28.0.0, L2 neighbours can no longer reach ports published to localhost. Direct routing to container IPs is blocked by default (gateway mode `nat`); `nat-unprotected` restores legacy access (version of that default: unconfirmed).
- **Sources:** docker-install-ubuntu, docker-packet-filtering, docker-port-publishing, docker-firewall-iptables, docker-firewall-nftables.

### M14 — data lifetime
- **Verdict:** confirmed.
- **Accurate:** "Data written to the container layer doesn't persist when the container is destroyed"; volumes "retain data even after the containers using them are removed"; tmpfs data is lost on stop/restart. Stop preserves the writable layer (not stated on the page opened — show it in the F1 lab).
- **Sources:** docker-storage-overview.

### M15 — root in a container
- **Verdict:** nuanced.
- **Accurate:** Without `userns-remap` (opt-in) or rootless mode, container UID 0 is host UID 0. But Docker drops all capabilities except an allowlist, so "root within a container has much less privileges than the real root" — until bind mounts of host paths, `docker.sock`, `--privileged` or added capabilities give it real reach. "The `docker` group grants root-level privileges to the user." `userns-remap` maps container root to e.g. host UID 231072; the daemon still runs as root (rootless runs both unprivileged).
- **Sources:** docker-security, docker-userns-remap, docker-linux-postinstall.

### M16 — memory limit
- **Verdict:** nuanced.
- **Accurate (cgroup v2):** memory controller charges page cache, anonymous memory, kernel structures (dentries/inodes) and TCP socket buffers. At `memory.max` the kernel reclaims first; "If… usage reaches this limit and can't be reduced, the OOM killer is invoked in the cgroup." `memory.high` throttles and never invokes OOM. `memory.events` has `oom` and `oom_kill` counters. So page cache counts toward usage but is reclaimable — high "usage" ≠ about to die.
- **Docker:** kernel "kills processes in a container"; `--memory-swap` unset ⇒ swap allowed equal to `--memory` (if host has swap); `--oom-kill-disable` only with `-m`. `OOMKilled` semantics changed (moby commit 57d2d6ef, Aug 2022, via mirror): set when **any** process in the container is OOM-killed since last start, immediately, not sticky. So a worker child can be OOM-killed while the container keeps running with `OOMKilled: true`.
- **Lab (cgroup v1):** `-m 64m --memory-swap 64m`, Python allocating 200 MB → exit 137, `OOMKilled=true`.
- **Sources:** kernel-cgroup-v2, docker-resource-constraints, docker-cli-run, moby-oomkilled-commit-mirror, lab-host-exitcodes.

### M17 — `--cpus`
- **Verdict:** nuanced.
- **Accurate:** `--cpus=1.5` ≡ `--cpu-period=100000 --cpu-quota=150000` (100 ms period). cgroup v2 `cpu.max` = `"$MAX $PERIOD"`, default `max 100000`; throttling visible in `cpu.stat` `nr_throttled`/`throttled_usec`. `--cpuset-cpus` restricts affinity (what the app *sees*); shares/weight (default 1024) only matter under contention.
- **Runtimes:** Python `os.cpu_count()` = logical CPUs in the system; `os.process_cpu_count()` (3.13+) = usable by affinity; neither mentions cgroup quota; override with `PYTHON_CPU_COUNT` / `-X cpu_count`. **Go 1.25+:** `GOMAXPROCS` defaults to the cgroup CPU limit if lower (disable: `GODEBUG=containermaxprocs=0`). JVM / Node: unconfirmed.
- **Lab:** `--cpus 1` on 8-CPU host: `nproc`=8, Python 3.10 (glibc) `cpu_count`=8, Python 3.13 (alpine) `cpu_count`=`process_cpu_count`=8. `--cpuset-cpus 0,1`: glibc Python `cpu_count`=8 / affinity 2; **musl** Python 3.13 `cpu_count`=2 (musl's CPU count follows affinity — observed, not sourced).
- **Sources:** docker-resource-constraints, kernel-cgroup-v2, python-os-cpu-count, go-1-25-release-notes, lab-host-cpucount.

### M18 — `depends_on`
- **Verdict:** confirmed + nuance.
- **Accurate:** Compose starts in dependency order but "does not wait until a container is 'ready', only until it's running." Conditions: `service_started`, `service_healthy` (needs `healthcheck`), `service_completed_successfully`. `restart: true` restarts dependents when the dependency is restarted by Compose. App-level retries still needed (healthy ≠ forever healthy).
- **Sources:** compose-startup-order.

### M19 — Alpine
- **Verdict:** nuanced.
- **Accurate:** musl distros can't use manylinux (glibc) wheels; PEP 656 defines `musllinux_X_Y_arch` tags. Today many popular packages ship musllinux wheels (lab: `numpy-2.5.5-cp313-cp313-musllinux_1_2_x86_64.whl` on python:3.13-alpine), so "Alpine forces compiling everything" is outdated — but any package without a musllinux wheel still builds from source. Other musl differences (DNS, perf): unconfirmed this round.
- **Sources:** pep-656, lab-host-cpucount.

---

## B. ⚠ items

### Build
- **BuildKit default:** Engine **23.0.0 (2023-02-01)** — "Set Buildx and BuildKit as the default builder on Linux"; "Alias `docker build` to `docker buildx build`." Docker Desktop: default (version unconfirmed). Windows-container builds fall back to the legacy builder. Capture host 19.03 uses the legacy builder by default. *Sources:* docker-relnotes-23, docker-buildkit.
- **Cache keys:** COPY/ADD: checksum from file contents/metadata, **mtime excluded** ("If only the mtime… changed, the cache is not invalidated"). RUN: command string only. Build args invalidate. Changing `SOURCE_DATE_EPOCH` invalidates from `WORKDIR` on. Secret values don't participate; secret IDs/mount paths do. *Source:* docker-build-cache-invalidation.
- **CI cache export/import:** backends `inline`, `registry`, `local`, `gha` (default `docker` driver only with containerd image store), `s3`, `azblob` (experimental, non-default driver). `mode=min` (default: only final-image layers) vs `mode=max` (all intermediate layers; not for inline). `gha`: default scope `buildkit`, each build overwrites unless scopes differ; branch-scoped access; Cache API v2 via `url_v2`. Cache mounts are "cumulative across builds"; whether exported: unconfirmed. *Sources:* docker-cache-backends, docker-cache-gha, docker-cache-optimize.
- **Recorded cache cases (lab-dind29-build-cache, Docker 29.10.2):** source edit re-runs `COPY . .` and `pip install` in the naive order, only `COPY . .` in the dependency-first order; a `requirements.txt` edit re-runs `COPY requirements.txt`, `pip install` and `COPY . .`; a change under `.git/` invalidates `COPY . .` unless `.dockerignore` lists `.git/`; a base tag moved upstream (old base deleted locally first, `--pull` not used) re-resolved to the new digest and rebuilt every step after `FROM`. Whether a builder still holding the old tag locally re-checks the registry without `--pull` is **unconfirmed**. `pip install` took 3.0–3.3 s for two packages.
- **ADD vs COPY:** COPY for context/stage files; ADD for remote URLs/Git/auto-extracting local tars, with checksum validation. *Sources:* dockerfile-reference, docker-build-best-practices.

### Process / runtime
- **PID 1 in a PID namespace:** only handled signals delivered to init from inside; from an ancestor namespace too, except SIGKILL/SIGSTOP forced. Orphans reparent to the namespace init (or a `PR_SET_CHILD_SUBREAPER`). If init dies, the kernel SIGKILLs everything in the namespace. *Source:* man-pid-namespaces.
- **`--init`:** first `docker-init` on PATH (tini); forwards signals, reaps zombies; preferred over a full init system. *Sources:* docker-cli-run, docker-multi-service.
- **Exit codes:** Docker docs: 125 daemon error, 126 command can't be invoked, 127 command not found; anything else is the command's own code. 137/143/139 = 128 + SIGKILL/SIGTERM/SIGSEGV (convention, observed in lab). Lab: missing cmd → 127 ("executable file not found in $PATH"), non-executable path → 126 ("permission denied"). *Sources:* docker-containers-run, lab-host-exitcodes.
- **CRLF/shebang (`exec /entrypoint.sh: no such file or directory`):** execve ENOENT covers "script or ELF interpreter does not exist" — `#!/bin/sh\r` names a non-existent interpreter. Lab reproduced exactly this message, **exit 1** (runc 1.1.1). The same message appears for a missing dynamic loader (e.g. glibc binary on Alpine) — follows from the same ENOENT rule, not reproduced. *Sources:* man-execve, lab-host-exitcodes.
- **`exec format error`:** execve ENOEXEC — "not in a recognized format, is for the wrong architecture…" Typical cause: image/binary for another arch without QEMU/binfmt; also a script lacking a shebang when exec'd directly. *Sources:* man-execve, docker-multi-platform.
- **HEALTHCHECK defaults:** interval 30 s, timeout 30 s, start-period 0 s, start-interval 5 s, retries 3. *Source:* dockerfile-reference.
- **live-restore:** off by default; keeps containers running while dockerd is down; patch-release upgrades only; not for Windows containers or Swarm services; 64K log buffer can block logging during long outages; enable with `"live-restore": true` + reload. Capture host: disabled. *Source:* docker-live-restore.

### Logging
- **json-file:** default driver; `max-size` default -1 (unlimited), `max-file` default 1 and only effective with `max-size` → **no rotation by default**. Docker recommends the `local` driver ("performs log-rotation by default"); json-file stays default for backward compatibility and Kubernetes. *Sources:* docker-logging-configure, docker-logging-json-file.

### Images / storage
- **OCI image:** index (per-platform list of manifests) → manifest (`schemaVersion: 2`, `mediaType application/vnd.oci.image.manifest.v1+json`, `config` descriptor, `layers` base-first; optional `subject`, `artifactType`, `annotations`) → config (`application/vnd.oci.image.config.v1+json`; arch/os, runtime config incl. Cmd/Entrypoint/Env/ExposedPorts, rootfs diff_ids, history). Layer media types: tar, tar+gzip required; tar+zstd recommended. Spec no longer defines ImageID (formerly config SHA-256). `Healthcheck` is a reserved field. *Sources:* oci-image-spec, oci-image-manifest, oci-image-config.
- **overlay2:** lowerdir (image) / upperdir (container) / merged; first write copies the **whole file** up; deletes → whiteout / opaque dir; up to 128 lower layers; write-heavy data → volumes. *Sources:* docker-overlay2, kernel-overlayfs.
- **containerd image store:** default for **fresh installs of Engine 29.0+** (not with `userns-remap`); upgrades keep overlay2 until `features.containerd-snapshotter: true`. Enables local multi-platform images and attestations. *Sources:* docker-containerd-store, docker-relnotes-29.
- **Multi-arch / buildx:** multi-platform image = list of per-platform manifests; strategies QEMU (slow for compute), multiple native nodes, cross-compilation. Needs an image store that supports manifest lists (containerd store) or a `docker-container` builder + `--push`. *Source:* docker-multi-platform.

### Registry
- **Docker Hub pull limits (per 6 h):** unauthenticated 100 per IPv4 address or IPv6 /64; Personal 200; Pro/Team/Business unlimited (fair use). Check via HEAD on `ratelimitpreview/test` → `ratelimit-limit`/`ratelimit-remaining`. Exceeded → HTTP 429, "You have reached your pull rate limit." OCI error code `TOOMANYREQUESTS`; `MANIFEST_UNKNOWN` = "manifest unknown to registry". *Sources:* docker-hub-pull-limits, oci-distribution-spec.

### Versions (as of 2026-12-18)
- Latest Docker Engine: **29.10.2 (2026-12-10)**. 29.0.0 (2025-11-10): containerd store default on fresh installs; experimental nftables; **cgroup v1 deprecated** (support until at least May 2029); Docker Content Trust removed from CLI; daemon min API v1.44 (later lowered to v1.40 in 29.3.0 per release-note page summary — re-check before teaching). *Source:* docker-relnotes-29.
- Capture host engine = Docker 19.03.11, API 1.40 (6+ years behind): `lab-host-*` only. Learner-facing recordings use the 29.10.2 sandbox (`lab-dind29-*`).

## Lab runs: host engine, Docker 19.03.11 (`lab-host-*`, 2026-12-18)
Research only; not shown in units. Commands kept minimal: `docker run --rm -m 64m [--cpus 0.5]` on `devcore-*` names; images removed after.
- PID 1 table and stop timings: see M8.
- `docker stop` results: `sh -c sleep` 10.72 s/137 · exec `sleep` 10.49 s/137 · `--init sleep` 0.46 s/143 · `--init sh -c sleep` 0.51 s/143 · `bash -c sleep` 10.47 s/137 · python sleep 11.41 s/137.
- Exit codes: 127, 126, `sh -c nosuchcmd` 127, child SEGV 139, child TERM 143, PID-1 self-SEGV 0, `exit 3` 3, OOM 137 + `OOMKilled=true`, CRLF entrypoint exit 1.
- CPU counts: see M17. Wheel: see M19.

## Lab runs: sandbox, Docker 29.10.2 (`lab-dind29-*`, 2026-12-18)
Outputs, capture scripts and `env.txt` are in `modules/docker/recorded/`.
- `lab-dind29-orientation`: build, image ls, run, ps, logs, exec, stop (exit 137), rm; port conflict (exit 125); unreachable engine message.
- `lab-dind29-build-cache`: see "Recorded cache cases" under Build. Image sizes 207 MB; cleanup in a later layer did not shrink the image.
- `lab-dind29-pid1`: 7 stop cases (exec/shell form, Debian/Alpine, handler, `--init`), see M8 and `recorded/pid1/`. These agree with the 19.03 timings above (10 s/137 without handling, near-instant 143 with `--init`).
- `lab-dind29-process` (unit B1): Tally is `python app.py` under `containerd-shim-runc-v2` on the host, PID 1 inside; same
  `uname -r`; `-m 256m` → cgroup v1 `memory.limit_in_bytes` 268435456; SIGSTOP/SIGCONT from the host work. Namespace IDs:
  ipc, mnt, net, pid, uts private; **cgroup and user shared with the host**. "Host" = the sandbox's Docker host (itself a
  container on the capture host).
  - `--network=host`: own UTS namespace (ID differs from the host's) but hostname = the host's. Docs agree on the separate
    UTS namespace ("all containers, including those with `--network=host`, have their own UTS namespace"; docker-cli-run).
  - cgroup namespace: dockerd documents `--default-cgroupns-mode` default `"private"` (docker-cli-dockerd) with no v1/v2
    distinction, yet the container shared the host's cgroup namespace on this cgroup v1 sandbox. Why (v1 fallback or this
    daemon's config) is **unconfirmed**; the unit states only the recorded behaviour.
  - `--pid=host` container (default capabilities, root) sent SIGSTOP to a host process: exit 0, process stopped.
- `lab-dind29-run-trace` (unit B2): no separate containerd process; dockerd itself listens on `containerd.sock`
  (Docker 29.8.0: "dockerd now uses the embedded containerd if no system containerd service is configured and containerd is
  not installed"; experimental since 29.7.0; docker-relnotes-29). Shim's parent is PID 1 (docker-init), no `runc` process
  while running. config.json: ociVersion 1.3.0, namespaces mount/network/time/uts/pid/ipc (no user, no cgroup), 14
  bounding capabilities. Warm `docker run --rm … true` 0.28–0.38 s; cold run with pull of alpine:3.21 3.36–3.53 s, then
  0.31 s. Events: create 0 ms, attach 1, start 88–115, die 281–312, destroy 286–317. Exit codes: CLI flag typo 125,
  missing image 125 (pull access denied), `-m 1k` 125 (daemon: minimum 6MB), command not found 127, not executable 126
  (both "OCI runtime create failed: runc create failed"), app's own exit 3.
- `lab-host-process-layout` (19.03.11, read-only `ps` on the host engine): separate `containerd` process; each
  `containerd-shim` is a child of containerd. Not shown in units.
- **Docs, B2:** containerd runtime v2: "containerd, the daemon, does not directly launch containers"; the shim is a
  sub-reaper and parent; containerd "reconnects to shims" when it boots (containerd-runtime-v2). OCI runtime: bundle =
  `config.json` + root filesystem; operations create/start/kill/delete (+ state); states creating/created/running/stopped
  (oci-runtime-spec, oci-runtime-bundle). Live restore: default off, "By default, when the Docker daemon terminates, it
  shuts down running containers"; patch releases only; not for Windows containers (docker-live-restore).
- `lab-dind29-restarts` (unit D2): `--restart always` crash loop (exit 1 after ~0.2 s): gaps between die and next start
  0.1, 0.1–0.2, 0.3–0.4, 0.7–0.8, 1.6, 3.1–3.2, 6.3–6.4, 12.8 s (3 runs) = 100 ms doubling; at 30 s `Restarting (1)`,
  RestartCount=9 (counts the scheduled restart). `docker logs` shows all runs. `docker stop` during the wait → stays
  `Exited (1)`. `on-failure:3` → RestartCount=3, Exited (1); `on-failure` + exit 0 → no restart. `--rm --restart always`
  → "conflicting options: cannot specify both --restart and --rm", exit 125. Health check failing (interval 1 s,
  retries 2) under `--restart always`: unhealthy, FailingStreak=7, RestartCount=0, still running after 8 s.
- **Docs, D2:** policies table and "starting successfully means that the container is up for at least 10 seconds"
  (docker-restart-policies, verbatim). Backoff start 100 ms, doubling, 1-minute cap, reset after 10 s: docker run
  reference, read only as a page summary; the doubling is confirmed by the recording, the cap is **unconfirmed**.
- `lab-dind29-logs` (unit D3): default `json-file map[]`; 50,000 lines of 75 chars → 6972 KiB json-file (~143 B/line),
  4,994,841 B with `local` (~100 B/line, all 50,000 lines kept, single file below 20 MB). `max-size=1m max-file=3` →
  files of 1,000,047 / 1,000,080 / 138,788 B (1m = 10^6 bytes), `docker logs` keeps 14,980 lines (oldest 035021).
  App writing `/tmp/tally.log`: `docker logs` 0 lines, `docker ps -s` size 1.88 MB. `docker system df` Containers
  2.118 MB while container dirs held ~14 MB of logs → system df does not count log files. `docker rm` deletes the log.
- **Docs, D3:** "By default, no log-rotation is performed"; local "recommended" and "to prevent disk-exhaustion";
  local defaults 20m × 5, compressed; daemon log changes "only affect containers that are created after"; dual logging
  cache 5 × 20 MB; delivery default blocking, non-blocking buffer default 1 MB and drops when full ("Applications are
  likely to fail in unexpected ways when STDERR or STDOUT streams block"). Whether docs state that docker logs ignores
  files inside the container: not stated (recorded instead).
- `lab-dind29-memory` (unit G1, all under `-m 64m --memory-swap 64m`): import in 10 MiB chunks as PID 1 → logs stop at
  50 MB, exit 137, OOMKilled=true, nothing logged. Same import in a child process → child return code -9, container
  still running, exit 0, **OOMKilled=true** (confirms M16 nuance on 29.10.2). `dd` of a 200 MB file → not killed;
  memory.stat cache 62.8 MB, rss 0.2 MB, usage_in_bytes 65.7 MB (at the limit), docker stats 2.7 MiB. `/proc/meminfo`
  MemTotal = the host's (~32 GB) while the cgroup limit is 67108864; no `-m` → 9223372036854771712. A process holding
  30 MiB shows 34.3 MiB in docker stats (~4.3 MiB Python overhead).
- **Docs, G1:** `--memory-swap` = `--memory` → no swap; unset → as much swap as `--memory` if the host has swap; -1 →
  unlimited. Without limits "the kernel may need to kill the host system's processes"; don't use `--oom-score-adj` /
  `--oom-kill-disable` to circumvent; disable only with `-m` (docker-resource-constraints). docker stats subtracts cache
  (docker-cli-stats). cgroup v2 `memory.max` hard limit, `memory.high` throttle that "never invokes the OOM killer",
  `memory.events` oom / oom_kill (kernel-cgroup-v2). No Docker page read states that `-m` maps to `memory.max`.
- `lab-dind29-cpu` (unit G2; the sandbox itself runs `--cpus 2` on 8 CPUs and reports nproc 8): `--cpus 0.5` →
  `cpu.cfs_quota_us` 50000, `cpu.cfs_period_us` 100000. nproc / os.cpu_count / affinity: 8/8/8 with no limit and with
  `--cpus 0.5`; `--cpuset-cpus 0` → nproc 1, cpu_count 8, affinity 1. Burst of 2 workers × 60 ms CPU, 20 times 1 s apart:
  no limit p50 60 / max 61 ms (nr_throttled 0); `--cpus 1` p50 100 / max 109 (22 of 65 periods throttled);
  `--cpus 0.5` p50 200 / max 211 (47 of 90, 6.09 s throttled). docker stats during the 0.5 run: 9.17%. A simple
  quota model over start phases gives max 110 / 210 ms; recorded medians sat near the worst case.
- `lab-dind29-ports` (unit E1; "the host" is the sandbox's Docker host): unpublished → host localhost:8000 refused,
  container bridge IP answers. `-p 8000:8000` → `0.0.0.0:8000`, held by `docker-proxy`. App on 127.0.0.1 behind `-p` →
  "Connection reset by peer" from the host, answers from inside. `--expose` alone: `docker port` empty; `-P` → random
  port (32768, then 32769 on a rerun). `-p 127.0.0.1:…` → reachable on loopback, refused on the host's network
  address. From another container, `localhost` is refused; `--add-host host.docker.internal:host-gateway` reaches the
  host's published port.
- Docs (E1, docker-port-publishing / docker-cli-run): default publish address is all host addresses (`0.0.0.0` and
  `[::]`), "insecure by default"; before 28.0.0 hosts on the same L2 segment could reach ports published to localhost;
  host can reach all ports of containers on bridge networks, remote hosts only published ones (nat gateway mode).
  `host-gateway` "resolves to the internal IP address of the host". Not stated in docs: the name `docker-proxy`
  (recorded in netstat), and that apps must listen on 0.0.0.0 (recorded behaviour, taught as such).
- `lab-dind29-dns` (unit E2): default bridge → `wget: bad address 'db:8000'`, by IP ok. User-defined network: name and
  `--network-alias` resolve; resolv.conf `nameserver 127.0.0.11`, `options ndots:0`. db's IP 172.19.0.2 → .3 after
  stop / another container started / start; name still works. Client on another network: name → bad address, IP →
  `download timed out`; after `docker network connect`, name works. Name missing (db not started) → Python
  `Name or service not known`.
- Docs (E2): default bridge "cannot refer to each other by name" (--link is legacy); user-defined bridges "provide
  automatic DNS resolution"; "embedded DNS server address is 127.0.0.11"; Compose creates `<project>_default` and
  assigns container IPs "dynamically ... each time a container starts".
- `lab-dind29-firewall` (unit E3; rules only inside the sandbox's network namespace, all removed and checked after):
  client is a container on a separate network calling the sandbox's address. `-p 5432:8000` → reachable; nat rule
  `-A DOCKER ! -i docker0 -p tcp --dport 5432 -j DNAT --to-destination <db-ip>:8000`; FORWARD jumps to DOCKER-USER
  then DOCKER-FORWARD. `INPUT -p tcp --dport 5432 -j DROP` → still reachable. `DOCKER-USER --dport 5432 -j DROP` →
  still reachable; `DOCKER-USER -m conntrack --ctorigdstport 5432 --ctdir ORIGINAL -j DROP` → timed out.
  `-p 127.0.0.1:…` and unpublished → refused from outside.
- Docs (E3): ports published by Docker "bypass your firewall rules" (install page, ufw/firewalld); packets "diverted
  before it reaches the INPUT and OUTPUT chains that ufw uses"; DOCKER-USER rules "processed before" Docker's; after
  DNAT flags "can only match internal IP addresses and ports" → use conntrack; don't modify Docker's rules;
  `iptables: false` "likely to break container networking"; nftables backend experimental since 29.0.0 and has no
  DOCKER-USER chain. Not stated: that published traffic traverses FORWARD (inferred from the chain layout; recorded).
- `lab-dind29-storage` (unit F1): file in the writable layer kept over stop/start (`docker diff` → `A /data.txt`), gone
  after rm (new container: "can't open"). Named volume read by a new container; Mountpoint
  `/var/lib/docker/volumes/devcore-data/_data`. Image with `VOLUME /seed`: `docker rm` left 1 anonymous volume,
  `docker rm -v` removed it. Empty named volume over `/seed` → `defaults.txt` copied in; empty bind mount → nothing.
  tmpfs (`--tmpfs /scratch:size=8m`): file present, empty after stop/start.
- Docs (F1): writable layer "doesn't persist when the container is destroyed"; volumes "retain data even after the
  containers using them are removed"; files "propagated (copied) into the volume by default" (`volume-nocopy`); bind
  mount: "pre-existing files are obscured"; tmpfs removed on stop, "may be written to a swap file"; `rm -v` removes
  anonymous volumes, named ones kept; `--rm` removes anonymous volumes. The /var/lib/docker/volumes path appears only
  in doc example output (recorded here). Not checked: `docker volume prune` defaults (not taught in detail).
- `lab-dind29-permissions` (unit F2; no userns-remap): image with `USER worker` (uid 1000) → `touch: … Permission
  denied` on a host folder owned 0:0 mode 755; inside, `ls -ln` shows 0 0. `chown 1000:1000` → written (owner 1000);
  `--user 0:0` → written (owner 0). A root container's file is `0 0` on the host. New named volume over the image's
  `/data` (owned 1000) → owned 1000, writable. `:ro` → `Read-only file system` even as root.
- Docs (F2): userns-remap maps container uid 0 to a subordinate host uid (/etc/subuid); "if volumes are mounted from the
  host, file ownership must be pre-arranged"; rootless runs "the Docker daemon and containers inside a user namespace";
  bind mounts `:z` shared / `:Z` private SELinux labels. Not stated: userns-remap is on by default (it is configured).
- `lab-dind29-crlf` (unit F3): CRLF `#!/bin/sh\r` → `exec /entrypoint.sh: no such file or directory`, **exit 255**
  on Docker 29.10.2 (the earlier `lab-host-exitcodes` run with runc 1.1.1 gave exit 1: the code is not stable). `ls -l`
  shows the file `-rwxr-xr-x`. `od -c` first line ends `\r \n`. LF + `#!/bin/bash` on alpine → identical message,
  exit 255. `sh /entrypoint.sh` → runs, output `starting tally\r`. After `sed -i 's/\r$//'` → starts, exit 0.
- Docs (F3, git-gitattributes): `eol=lf` uses "the same line endings in the working directory as in the index";
  `text=auto` lets Git decide; "If the text attribute is unspecified, Git uses the core.autocrlf configuration
  variable". That autocrlf=true is common on Windows is not sourced (softened to "a common setting").
- `lab-dind29-image-anatomy` (unit C2; throwaway `devcore-registry` on 127.0.0.1:5099, removed with -v): image from
  alpine:3.21 + ARG/RUN/ENV/USER/CMD → 2 RootFS layers, first identical to alpine's; RUN layer 8.19kB, others 0B.
  `latest` pushed as v1 (digest 117dacded7ad…) then v2 (1eef12cc307e…); `run :latest` → v2, `run @<first digest>` → v1.
  Registry object is an OCI index with the amd64 image manifest and an `attestation-manifest` (architecture "unknown").
  `docker save` → `blobs/`, `index.json`, `manifest.json`, `oci-layout`, 8 blobs.
- Docs (C2): pull by digest "pin[s]" the version; `:latest` is the default tag; provenance `mode=min` attestations "added
  to images by default" (docker driver needs the containerd store) and "attach to images as a manifest in the image
  index"; OCI index "points to specific image manifests"; manifest references config "by digest". Not stated: the
  attestation's "unknown" platform (recorded) and how the local image ID is computed (left vague in the unit).
- `lab-dind29-secrets` (unit C3; fake token `FAKE-TOKEN-devcore-0000`): `--build-arg` used only in RUN → 2 matches in
  `docker history --no-trunc`, 0 in inspect, 0 layers. COPY .env + `rm` in the next RUN → `ls -a /app` empty, 0 in
  history/inspect, 1 layer contains it. ENV → 1 in history, 1 in inspect. `RUN --mount=type=secret` + `--secret
  id=…,src=token.txt` → step succeeds, 0/0/0, `/run/secrets` absent at run time.
- Docs (C3): "Build arguments and environment variables are inappropriate for passing secrets ... they persist in the
  final image"; secret default path `/run/secrets/<id>`, available "for the duration of the build instruction", "without
  baking them into the image or build cache"; `env=` since Dockerfile v1.10.0; SSH mounts for private git; build check
  SecretsUsedInArgOrEnv. Deleted-file-stays-in-layer: overlay2 whiteouts (see the overlay2 bullet above). Multi-stage
  cache caveat in the interview follow-up is not recorded.
- `lab-dind29-multi-arch` (unit C4; x86_64, 0 binfmt handlers, none installed on purpose because binfmt_misc is a
  host-wide kernel setting): alpine:3.21 lists 8 platforms, each with an unknown/unknown attestation entry. `run
  --platform linux/arm64 alpine uname -m` → `exec /bin/uname: exec format error`, exit 255. arm64 build with RUN →
  `exec /bin/sh: exec format error`, step exit 255. arm64 COPY-only build succeeds (`linux/arm64`); running it prints
  the platform-mismatch WARNING then `exec /bin/cat: exec format error` (255). `buildx build --platform
  linux/amd64,linux/arm64 --push` (COPY-only) → index with both; `run` prints the file (host variant).
- Docs (C4, docker-multi-platform): Docker "automatically selects the correct variant based on the host's
  architecture"; QEMU "can be much slower than native builds"; binfmt install command and "registers them with
  binfmt_misc"; `FROM --platform=$BUILDPLATFORM` + TARGETOS/TARGETARCH for cross-compilation. Not stated in docs:
  the text "exec format error" (recorded) and what `run --platform` does beyond "Set platform" (recorded).
- `lab-dind29-security` (unit H1; the socket is the sandbox's own daemon): container with docker.sock (+ CLI binary)
  lists containers, starts `-v /:/host` and reads `/work/marker.txt`, stops another container; with the socket `:ro`
  it still stops it. CapEff default `00000000a80425fb` (decodes to the 14 documented defaults), `--cap-drop ALL` 0,
  `--privileged` `3fffffffff`. Default root: `mount: permission denied`, `ip link add` → Operation not permitted;
  privileged can mount tmpfs. Hardened (`--user 10001 --cap-drop ALL --read-only --tmpfs /tmp --security-opt
  no-new-privileges`) runs; `/tmp` writable; `touch /etc/x` → Read-only file system. SecurityOptions: apparmor, seccomp.
- Docs (H1): default capability table (14 names); `--privileged` "gives all capabilities" and access to all devices;
  seccomp default "disables around 44 system calls out of 300+"; "only trusted users should be allowed to control your
  Docker daemon"; docker group grants root-level privileges (docker-linux-postinstall). Not found in docs read: the
  socket-mount risk by name and `:ro` behaviour (both recorded).
- `lab-dind29-base-images` (unit H2; images pulled 2026-12-18 and removed after): sizes ubuntu:24.04 119MB,
  debian:12-slim 116MB, alpine:3.21 25MB, python:3.12 1.64GB, -slim 179MB, -alpine 74.9MB, distroless python3-debian12
  80.3MB, scratch + static busybox 1.99MB. Packages: ubuntu 92, debian-slim 88, alpine 15, python:3.12 469, slim 87,
  python-alpine 38; libc glibc except alpine (musl). distroless and scratch: `exec: "sh": executable file not found`
  (127). distroless python3-debian12 runs Python 3.11.2 on glibc 2.36. pip's first wheel tag: slim
  `cp312-cp312-manylinux_2_41_x86_64`, alpine `cp312-cp312-musllinux_1_2_x86_64`.
- Docs (H2): best practices "built from a trusted source and keep it small", separate build and slimmer production
  images, "rebuild your images regularly", pinning a digest opts "out of automated security fixes"; distroless "do not
  contain package managers, shells"; `:debug` variants; python slim and alpine (musl caveat) variant notes; scratch.
- `lab-dind29-compose-startup` (unit I1; Compose v5.8.1, project devcore-startup removed with -v): api connects
  once to db:5432 (busybox `nc -z`). Short `depends_on`: `api: cannot reach db:5432`, exit 1 (db shows 137 because
  `--abort-on-container-exit` stopped it). Healthcheck `pg_isready` at 1s + `service_healthy`: `up -d` returned after
  ~2 s, api connected, db `healthy 3 checks`. `restart: on-failure` without waiting: 3 failed starts, then connected
  (RestartCount 3). Timings vary by machine.
- Docs (I1): Compose "does not wait until a container is "ready", only until it's running"; long-form conditions
  service_started / service_healthy / service_completed_successfully; `restart: true` only for explicit Compose
  operations; healthcheck has the same defaults as HEALTHCHECK. Not stated in the pages read: whether an unhealthy
  container is restarted (the healthcheck glossary entry covers Engine behaviour from earlier sources).
- `lab-dind29-production` (unit J1; images and container devcore-prod* removed after): before
  (`Dockerfile.ordered`) `User=` empty, `Healthcheck=null`, `uid=0(root)`, 207MB; after (digest-pinned base,
  `--no-cache-dir`, `USER 10001`, HEALTHCHECK) `uid=10001 gid=0(root)`, 202MB. Run with `--read-only --tmpfs /tmp
  --cap-drop ALL --security-opt no-new-privileges --memory 256m --pids-limit 100 --restart on-failure:5 --log-opt
  max-size=10m --log-opt max-file=3`: healthy; inspect shows each setting; `touch /app/x` → Read-only file system.
  `buildx build --sbom=true --output type=local` wrote `sbom.spdx.json` with 107 package SPDXIDs including flask,
  requests, openssl, libc6. Vulnerability scanning not recorded (needs an online database).
- Docs (J1): SBOM via `--sbom=true`, Syft scanner plugin by default, SPDX JSON, final stage only by default;
  `docker scout cves` lists CVEs, `--exit-code` returns 2; `--pids-limit` "Tune container pids limit"; `--read-only`
  mounts the root filesystem read-only; json-file `max-size` defaults to -1 (unlimited), `max-file` needs `max-size`;
  Dockerfile USER: without a primary group the root group is used (read via a summary; matches the recording);
  Kubernetes securityContext fields read via a summary (only named, not quoted, in the unit).
- Capstone `friday-deploy` (D9): no new recordings. Clues reuse `recorded/ports/` (03 loopback bind → reset, 01 not
  published → refused), `recorded/memory/01` (exit 137, OOMKilled=true), `recorded/restarts/01` (137 with
  oom=false), `recorded/build-cache/02` vs `04` and `07`. The plan's "slow rollback because of image size" was
  dropped: the recorded naive/ordered/cleanup images are all 207MB, so the third failure is the broken build cache.
  The incident clock's minutes are illustrative and labelled simulated.
- Field guide (D9): built from recorded error text rather than per-unit `errors:` metadata (which the units do not
  have). Each entry's message and exit code are checked against its recording by `fieldguide.test.ts`; meanings repeat
  what the linked unit teaches.
- `lab-dind29-why` (unit A1; python:3.7-slim and devcore-why:1 removed after): two "laptops" simulated with
  python:3.12-slim and python:3.7-slim. 3.12.16 installs `requirements.txt` (exit 0); 3.7.17 → `Requires-Python >=3.8`
  list and `No matching distribution found for flask==3.0.3` (exit 1). The image built from Dockerfile.ordered gives
  Python 3.12.16, Flask 3.0.3, requests 2.32.3 on both runs. `time docker run --rm alpine:3.21 true`: 0.82 s, 0.88 s,
  0.36 s (sandbox, 2 CPUs); idle `sleep` container 340KiB. No VM was started: the VM comparison is from the docs.
- Docs (A1): Docker "every container on a machine shares that machine's kernel", no OS to boot, kernel vs hardware
  boundary; chroot(2) in SVr4/4.4BSD and "not intended to be used for any kind of security purpose"; jails extend chroot
  (handbook read via a summary); LXC "a userspace interface for the Linux kernel containment features"; OCI launched
  June 22nd 2015 by Docker, CoreOS and others; Flask 3.0.3 requires Python >=3.8.
