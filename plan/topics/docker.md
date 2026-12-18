# Docker — Benchmark Module Plan

Status: draft v1 (pre-research) · Track: Infrastructure · Role: **quality benchmark**
Design rules: [`../app-design.md`](../app-design.md) · Stages: [`../stages/docker.md`](../stages/docker.md)
Every unit runs L1 Basics → L4 Senior (app-design §3.3).

> D0 research verdicts: `modules/docker/research/notes.md`. Corrections are applied in
> `../stages/docker.md` §0.2; read the notes before writing any unit. Items marked
> ⚠ are known to vary by version/distro and must be confirmed explicitly.

---

## 1. Module goal

After this module a developer can:

- Explain a container as **a Linux process with namespaces, cgroups and a layered root filesystem** — and reason from that model.
- Design Dockerfiles for fast builds, small/secure images and correct runtime behaviour.
- Diagnose the common production failures (exits, restarts, OOM, networking, storage, permissions, arch mismatch) from symptoms.
- Make and defend decisions: base image, build strategy, volume type, network mode, resource limits, rootless/user.
- Answer senior interview questions on Docker internals and operations, including follow-ups.

Version baseline: latest stable Docker Engine + BuildKit, cgroup v2, overlay2, Linux host.
Docker Desktop (macOS/Windows VM) differences called out where they change behaviour.

## 2. Knowledge map

```
A. Why containers ──► B. Container = process ──► C. Images & builds ──► J. Production
                          │        │                    │
                          ▼        ▼                    ▼
                    G. Resources  D. Lifecycle     H. Security
                                   │
                          ┌────────┴────────┐
                          ▼                 ▼
                    E. Networking      F. Storage ──► I. Compose
                                                         │
                                   ──► kubernetes.* (cross-module)
```

### Units

| ID | Unit (opens with this situation) | Mechanism taught | Primary format |
|---|---|---|---|
| A0 `orientation` ★ **benchmark (newcomer)** | "Your team says 'just ship the container' — what does that even mean?" | The job Docker does, use cases, core vocabulary, landscape & alternatives (see §2.1) | Situation + Explorable (vocabulary map) + Landscape |
| A1 `why-containers` | "Works on my machine" — app fails on teammate's box / CI | Dependency & environment drift; history: chroot → jails → LXC → Docker → OCI; VM vs container cost model | Situation + Decision |
| B1 `container-is-a-process` | `ps` on the host shows your "container" as an ordinary PID | Namespaces (pid, net, mnt, uts, ipc, user, cgroup), same kernel | Explorable: namespace lens |
| B2 `docker-run-trace` | What *actually* happens between Enter and your app's first log line? | CLI → dockerd → containerd → shim → runc → namespaces/cgroups → pivot_root → exec | Trace |
| C1 `build-cache` ★ **benchmark** | Image is 1.2 GB; one-line change rebuilds for 4 min | Layers, overlay2, cache keys, invalidation cascade, build context, multi-stage | Explorable + Trace + Recorded |
| C2 `image-anatomy` | `latest` deployed something different than yesterday | OCI manifest/config/layers, content addressing, tags vs digests, multi-arch index | Explorable |
| C3 `build-secrets-and-args` | API key found in a public image | ARG/ENV persistence in history/layers, `--mount=type=secret`, `--mount=type=cache` | Incident + CodeCompare |
| C4 `multi-arch` | `exec format error` on deploy from an M-series Mac | Image platforms, emulation (QEMU), buildx multi-platform builds | Incident |
| D1 `pid1-and-signals` | `docker stop` takes exactly 10 s; graceful shutdown never runs | PID 1 signal semantics, exec vs shell form, `--init`/tini, SIGTERM→SIGKILL, zombie reaping | Explorable: stop timeline |
| D2 `exit-codes-restarts` | Container restarts in a loop with no obvious error | Exit codes (0, 1, 126, 127, 137, 139, 143), restart policies, backoff, healthchecks | Incident lab |
| D3 `logs` | Host disk 100% full on a quiet server | Logging drivers, json-file without rotation ⚠, stdout/stderr contract | Incident |
| E1 `networking-basics` | App works inside container but `curl localhost:8080` from host fails | Bind 127.0.0.1 vs 0.0.0.0, port publishing, NAT path (veth, bridge, iptables/nftables ⚠) | Trace: packet path |
| E2 `service-discovery` | Container A can't reach B by name | Default bridge vs user-defined network, embedded DNS (127.0.0.11), host/none networks | Explorable |
| E3 `published-ports-firewall` | Database "protected by ufw" is reachable from the internet | Published ports bypass host firewall rules ⚠; bind to specific IPs | Incident |
| F1 `data-persistence` | Database data gone after `docker rm` | Writable layer vs named volume vs bind mount vs tmpfs; anonymous volumes from `VOLUME` | Explorable |
| F2 `permissions` | `Permission denied` writing to a bind mount | UID/GID mapping, non-root users, user namespaces, rootless | Incident |
| F3 `crlf-entrypoint` | `exec /entrypoint.sh: no such file or directory` — but the file exists | Shebang interpreter lookup, CRLF line endings, missing loader in scratch/alpine (musl) | Incident |
| G1 `memory-limits` | Container killed with exit 137, no app error logged | cgroup v2 memory limits, OOM killer, `OOMKilled` flag, page cache vs RSS ⚠ | Explorable: memory graph |
| G2 `cpu-limits` | p99 latency spikes, CPU usage looks low | CFS quota/period throttling, `--cpus` vs `--cpuset-cpus`, runtimes that read host CPU count (e.g. Python `os.cpu_count()`) ⚠ | Explorable: throttle timeline |
| H1 `container-security` | Mounting `docker.sock` "just for monitoring" | Root in container, capabilities, `--privileged`, docker.sock = host root, rootless, seccomp/AppArmor | Decision |
| H2 `base-image-choice` | Choosing between ubuntu, slim, alpine, distroless, scratch | Size vs attack surface vs debuggability; musl vs glibc wheels ⚠ | Decision lab |
| I1 `compose-startup-order` | API crashes on boot because DB "isn't ready" | `depends_on` start vs `condition: service_healthy`, healthchecks, retries in app | Incident |
| J1 `production-hygiene` | Pre-prod review checklist for an image | Pin digests, scanning, SBOM, non-root, read-only rootfs, handoff to K8s | Decision + cross-links |
| X `incident-lab` | Mixed incidents, random cause | All of the above | Incident (module-level) |
| Y `interview-drill` | Mock interview | All of the above | InterviewDrill (module-level) |

Order for the slice build: **A0 + C1 → D1 → B1 → G1 → E1 → F1**, then the rest.
A0 sets the newcomer bar (someone who has never used Docker can follow C1 after it).
C1 sets the depth bar and exercises the most formats (Situation, Predict, Explorable, Trace, Recorded, DeepDive, Decision).

### 2.1 Orientation unit (A0) content

**The job.** Package an application *with* everything it needs to run (runtime, libraries, config
defaults) into one artifact that runs the same on a laptop, CI and servers — and run it isolated
from other apps on the same machine.

**Use cases.** Reproducible dev environments · consistent CI builds · shipping services to servers/Kubernetes ·
running throwaway dependencies locally (Postgres, Redis) · isolating tools with conflicting dependencies.
**Common misuse.** Treating containers as VMs (SSH in, patch in place) · storing data in the container filesystem · assuming it is a strong security boundary by default.

**Core vocabulary** (each becomes a `glossary.yaml` entry; shown as one connected map):

```
Dockerfile ──build──► Image ──run──► Container
                       │  ▲               │
                 push  │  │ pull          ├─ Volume (data that outlives it)
                       ▼  │               ├─ Network / Port (how it's reached)
                     Registry             └─ Logs / Exit code
```

Terms: Dockerfile, image, layer, tag, digest, registry, container, Docker Engine (daemon), Docker CLI,
Docker Desktop, volume, bind mount, network, port publishing, Compose, build context, BuildKit,
OCI, container runtime (containerd, runc).

**Landscape & alternatives** (`Landscape` block; verify every row in Phase 0 ⚠):

| Option | What it is | Choose it when | Not when |
|---|---|---|---|
| Virtual machines | Full OS per app on a hypervisor | Need a different kernel/OS, strong isolation | Fast startup / density matter |
| Podman | Daemonless, rootless-first container engine, Docker-compatible CLI | Rootless by default, no daemon, RHEL ecosystems | Team relies on Docker Desktop/Compose specifics ⚠ |
| containerd + nerdctl | The runtime underneath Docker/Kubernetes, used directly | Minimal footprint, K8s nodes | You want the full dev UX |
| LXC/LXD (Incus) | "System containers" that behave like light VMs | Running a full OS userland | Shipping single app images |
| Buildpacks | Build images from source without a Dockerfile | Standardized builds across many services | Need fine control of the image |
| Nix / virtualenv / version managers | Reproducible dependencies without containers | Only language deps differ | Need OS-level isolation/packaging |
| Kubernetes | Orchestrator that *runs* containers across machines | Many services, many nodes | Not an alternative to building images — complementary |

**How it fits.** Docker builds and runs images; registries store them; CI builds and pushes them;
Kubernetes runs them at scale (links → `kubernetes.reconciliation`).

**Prove it.** Given 4 short scenarios, the learner picks Docker / VM / Podman / "no container needed" and justifies.

### 2.2 Term coverage rule for this module
Every unit lists `terms_introduced` / `terms_used`; e.g. C1 introduces *layer, build cache, build context,
cache key, multi-stage build, `.dockerignore`, whiteout* and relies on *image, Dockerfile* from A0.
Each feature taught (e.g. multi-stage builds, volumes, healthchecks) states: what it is for, what people did
before it, alternatives, and when not to use it.

## 3. Benchmark unit: C1 `build-cache` — full design

### 3.1 Situation
A Python API repo. Naive Dockerfile:

```dockerfile
FROM python:3.x
WORKDIR /app
COPY . .
RUN apt-get update && apt-get install -y build-essential
RUN pip install -r requirements.txt
CMD python app.py
```

Recorded: `docker build` after editing one line of `app.py` — every step re-runs, timing shown,
`docker images` shows the size. (All numbers from the recorded run, not invented.)

### 3.2 Predict
1. "You change only `app.py`. Which steps re-run?" (learner selects steps)
2. "You add `RUN rm -rf /root/.cache` as a final step. Does the image get smaller?" (yes/no + why)

### 3.3 Mechanism — Explorable "Build cache lab"
- Left: Dockerfile whose lines can be **reordered** (drag / keyboard), toggled, or swapped for alternatives.
- Top: "change a file" chips — `app.py`, `requirements.txt`, `.git/`, `README.md`.
- Centre: build timeline — each instruction shows `CACHED` or rebuilt, with cost weight.
- Right: layer stack — each layer with size; the cascade animates top-down from the first miss.
- Toggles: `.dockerignore` on/off, multi-stage on/off, BuildKit cache mount on/off.

Model rules (to be verified and encoded in `model.ts`, each with a test):
- Cache key per instruction derives from parent layer + instruction; for `COPY`/`ADD` also a checksum of file contents and metadata (e.g. permissions) — mtime excluded.
- `RUN` cache key is the command string — it does **not** notice remote content changes (stale `apt-get update` problem).
- First miss invalidates every following instruction.
- Build context = files sent to the builder; `.dockerignore` shrinks it and stops irrelevant files busting `COPY . .`.
- Deleting files in a later layer does not reduce image size (lower layer still contains them).
- Multi-stage: only the final stage's layers ship.

### 3.4 Under the hood (DeepDive)
- **overlay2 Trace**: lowerdirs (image layers, read-only) + upperdir (container writable) → merged view. Step through: read (from top-most layer containing file), write (copy-up of the whole file), delete (whiteout file).
- Layers are tar diffs addressed by digest; identical layers shared across images and pulls.
- BuildKit: DAG solver, parallel stages, skips unused stages, cache export/import for CI ⚠.

### 3.5 Break it (failure modes)
| Symptom | Clue | Cause | Fix |
|---|---|---|---|
| Every build reinstalls deps | `COPY . .` before `pip install` | Source change busts deps layer | Copy lockfile first, install, then copy source |
| Image still huge after cleanup | `docker history` shows big early layer | Deleted in a later layer | Clean in the same `RUN`, or multi-stage |
| Package install uses stale index | Cached `apt-get update` layer | RUN cache keyed on string | Combine update+install in one RUN; pin versions |
| Cache never hits in CI | Fresh runner each build | No persistent builder cache | Registry/GHA cache export (default driver needs the containerd image store; otherwise a `docker-container` builder) |
| Build context upload is slow | "transferring context: 800MB" | No `.dockerignore` (node_modules, .git, data) | Add `.dockerignore` |

### 3.6 Decision
Constraints: CI time budget, image size budget, need for compilers at build time, need to debug in prod.
Options: single stage + cleanup · multi-stage builder→runtime · slim vs distroless final stage · cache mounts.
Consequences shown per option (build time, size, attack surface, debuggability) — numbers from recorded runs.

### 3.7 Prove it (transfer)
A Node.js Dockerfile (not Python — new case) with a different ordering bug + a secret copied in
an early layer. Learner predicts which steps rebuild after a change and whether removing the secret later makes it safe.

### 3.8 Interview
- Walk me through how Docker decides whether to use the cache for a step.
- Why doesn't `rm` in a later `RUN` shrink the image? How would you prove it?
- How do multi-stage builds work and what ends up in the final image?
- How would you make CI builds fast when runners are ephemeral?
- What is a layer physically on disk? What is copy-up and when does it hurt performance?
- Follow-ups: "what if the file is 5 GB and you append one byte?", "how are layers shared between images?"

### 3.9 Sources to verify against (Phase 0)
Docker docs: build cache, Dockerfile reference, best practices, multi-stage, BuildKit, `.dockerignore`, storage drivers / overlay2;
OCI image spec; Linux kernel overlayfs documentation; BuildKit repository docs.

## 4. Second benchmark-quality unit: D1 `pid1-and-signals` (summary)
- Situation: `docker stop` always takes 10 s, shutdown hooks never run, then exit 137.
- Explorable timeline: choose `CMD` form (exec/shell), app has SIGTERM handler y/n, `--init` y/n, stop timeout → watch signal delivery, who is PID 1, SIGKILL at timeout, exit code.
- Under the hood: kernel treats PID 1 in a namespace specially — no default action for signals it doesn't handle; zombie reaping; tini.
- Verified (D0 lab, Docker 19.03): Debian/Ubuntu `sh` (dash) stays PID 1 in shell form; busybox/bash exec the last command. Exec form without a SIGTERM handler still waits 10 s → exit 137; `--init` → ~0.5 s, exit 143.

## 5. Visualizations / sims inventory

| Sim | Used by | Kind |
|---|---|---|
| Build cache lab | C1 | Explorable |
| overlay2 read/write/delete | C1, F1 | Trace |
| `docker run` call chain | B2 | Trace |
| Namespace lens (host view vs container view) | B1, H1 | Explorable |
| Stop/signal timeline | D1, D2 | Explorable |
| Memory vs limit graph (OOM) | G1 | Explorable |
| CPU quota throttling timeline | G2 | Explorable |
| Packet path host→bridge→veth→container | E1, E3 | Trace |
| Network/DNS topology | E2 | Explorable |
| Storage lifetimes (rm container → what survives) | F1 | Explorable |
| Incident console (clues: logs, inspect, events, stats) | D2, D3, F2, F3, I1, X | Incident |

## 6. Recorded runs needed (capture env)
- Linux VM, pinned Docker Engine/BuildKit, cgroup v2, overlay2. Separate capture on Docker Desktop where behaviour differs.
- Scripts per unit in `modules/docker/recorded/<unit>/capture.sh`; output + `env.json` (versions, kernel, arch, date).
- Sample repos (Python API, Node app) live in `modules/docker/recorded/fixtures/`.

## 7. Interview drill bank (module-level, seed list)
VM vs container (kernel sharing, isolation limits) · what is an image physically · CMD vs ENTRYPOINT and forms ·
COPY vs ADD · reduce image size · how isolation works (namespaces/cgroups) · what happens on `docker run` ·
container exits immediately — why · exit 137 vs 143 · volumes vs bind mounts · how port publishing works ·
container DNS · securing containers (non-root, caps, read-only, rootless) · docker.sock risk ·
tags vs digests · multi-arch images · Docker vs containerd vs runc · how Kubernetes relates (CRI).

## 8. Source list (to research and pin in `sources.yaml`)
- docs.docker.com — Engine, Build/BuildKit, Dockerfile reference, storage, networking, logging, resource constraints, security, Compose.
- OCI image-spec and runtime-spec (github.com/opencontainers).
- moby/moby, moby/buildkit, containerd, runc repositories (docs + relevant issues).
- Linux kernel docs: namespaces(7), cgroups v2, overlayfs; man pages: signal(7), pid_namespaces(7).
- Books (for depth, verify editions): e.g. *Container Security* (Liz Rice), *Docker Deep Dive* (Nigel Poulton).
- Engineering blogs / postmortems for incidents (cite only what is actually found).

## 9. Exit criteria for the benchmark
- A0, C1 and D1 pass the quality bar in `app-design.md §8`.
- Learner test (3–5 devs, mixed seniority) shows better predictions and diagnosis after the unit.
- The checklist and formats are frozen as the standard for all following units and modules.
