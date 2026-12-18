# Stages — Docker Module (benchmark)

Status: draft v1 · Topic plan: [`../topics/docker.md`](../topics/docker.md) · Core stages: [`core-app.md`](core-app.md)

This module is the **benchmark**: every later module copies its process, quality bar and level of
care. Spend the effort here. Every unit runs **L1 Basics → L2 Practitioner → L3 Production → L4 Senior**.

> D0 research done: see `modules/docker/research/notes.md` (verdicts, corrections, unconfirmed items) and `sources.yaml`. Misconception table below is corrected accordingly.

---

## 0. Creative spine

### 0.1 One running story: "Tally"
The learner joins a small team as the engineer who owns **Tally** — a realistic, small system:

```
tally-api     Python (FastAPI) HTTP API
tally-worker  Python background worker (CSV imports, reports)
postgres      database
redis         queue between api and worker
```

Every unit's situation comes from Tally's life, so problems connect instead of being random:

| Unit | Tally moment |
|---|---|
| A0 | Day 1: "We ship Tally as containers." What does that mean? |
| A1 | A teammate's laptop can't run Tally; CI fails with a different Python |
| B1–B2 | Where is Tally actually running? `ps` on the host shows it |
| C1 ★ | Every one-line change to Tally reinstalls all dependencies in CI |
| C2 | Prod runs a different `tally:latest` than staging |
| C3 | A database password is found in a public Tally image |
| C4 | Built on an M-series Mac, deploy fails: `exec format error` |
| D1 | Every deploy hangs 10 s; in-flight CSV imports are corrupted |
| D2 | `tally-worker` restarts in a loop at night |
| D3 | Server disk 100% full; Tally hasn't changed in weeks |
| E1 | API runs, but `curl localhost:8000` from the host fails |
| E2 | API can't reach `postgres` by name |
| E3 | Postgres turns out to be reachable from the internet |
| F1 | After `docker rm`, all test data is gone |
| F2 | Worker can't write reports to the bind-mounted folder |
| F3 | `entrypoint.sh: no such file or directory` — committed from Windows |
| G1 | Worker dies with exit 137 importing a big CSV, no error logged |
| G2 | API p99 latency spikes at low CPU usage |
| H1–H2 | Security review before going to a customer |
| I1 | `docker compose up`: API crashes because Postgres isn't ready |
| J1 | Production readiness review |
| Capstone | **The Friday deploy** — several causes at once |

The Tally source, Dockerfiles (bad and good versions) and Compose files live in
`modules/docker/recorded/fixtures/tally/` and are what the recorded runs actually use.

### 0.2 Misconception inventory (seed — drives Predict questions)
Each becomes an id tagged on predictions and resurfaced later (core 0.7). Verify each in D0.

| Id | Misconception | Truth (to verify) | Unit |
|---|---|---|---|
| M1 | A container is a lightweight VM | A process on the host kernel with namespaces/cgroups | A1, B1 |
| M2 | Deleting files in a later layer shrinks the image | Lower layers still contain them | C1 |
| M3 | Changing any file rebuilds only that step | First cache miss invalidates every later step | C1 |
| M4 | `RUN apt-get update` re-fetches each build | Cached by command string | C1 |
| M5 | `latest` means newest | It's just a default tag name; mutable | C2 |
| M6 | Removing a secret in a later step makes the image safe | Still in earlier layer / history | C3 |
| M7 | `docker stop` kills immediately | Sends the stop signal (SIGTERM unless `STOPSIGNAL`/`--stop-signal`), waits (10 s Linux, 30 s Windows containers), then SIGKILL | D1 |
| M8 | Exec-form CMD is enough for graceful shutdown | Shell form keeps `sh` as PID 1 on Debian/Ubuntu (dash), but busybox/bash exec the last command. **And** even exec form fails if the app has no SIGTERM handler: PID 1 ignores unhandled signals → 10 s → exit 137. `--init` fixes it (lab: 0.5 s, exit 143) | D1 |
| M9 | Restarting the container fixes it | Hides the cause, loses evidence | D2 |
| M10 | `EXPOSE` publishes the port | Metadata only; `-p` publishes, `-P` publishes all exposed ports to random host ports | E1 |
| M11 | `localhost` in a container is the host | It's the container's own network namespace | E1 |
| M12 | Containers find each other by name everywhere | Only on user-defined networks (embedded DNS at 127.0.0.11); the default bridge copies the host's resolv.conf | E2 |
| M13 | The host firewall protects published ports | Published ports bypass ufw and firewalld (Docker docs); use `DOCKER-USER` rules or bind to `127.0.0.1`. nftables backend (experimental since 29.0) has no `DOCKER-USER` | E3 |
| M14 | Data is lost when a container stops | Lost on remove, not on stop; volumes survive | F1 |
| M15 | Root in a container isn't real root | Same UID 0 with a reduced capability set; becomes host-root-equivalent via bind mounts, `docker.sock`, `--privileged` or added caps. User namespaces/rootless remap it. The `docker` group = root | F2, H1 |
| M16 | A memory limit makes the app use less memory | At the limit the kernel first reclaims (page cache counts but is reclaimable), then OOM-kills a process in the container — not necessarily PID 1. `OOMKilled` = any process killed; exit 137 only if PID 1 died | G1 |
| M17 | `--cpus=2` means the app sees 2 CPUs | Quota is CPU time per period. Python `os.cpu_count()`/`process_cpu_count()` ignore it (latter follows affinity only); Go ≥1.25 sizes GOMAXPROCS to the quota | G2 |
| M18 | `depends_on` waits until the DB is ready | Only start order unless `condition: service_healthy` (or `service_completed_successfully`); `restart: true` restarts dependants | I1 |
| M19 | Alpine is always the best base image | Size vs musl compatibility vs debuggability; musllinux wheels are now common, so the wheel gap is smaller than it was | H2 |

### 0.3 Error-message index (seed for the Field guide)
`exec format error` · `exec /entrypoint.sh: no such file or directory` (CRLF shebang; lab exit 1, not 127) · `port is already allocated` ·
`bind: address already in use` · `Cannot connect to the Docker daemon` · `permission denied … docker.sock` ·
`no space left on device` · `OOMKilled: true` / exit 137 · exit 143 · exit 126 / 127 · `manifest unknown` ·
`toomanyrequests` / HTTP 429 "You have reached your pull rate limit" (Docker Hub: 100 pulls/6 h unauthenticated, 200 Personal) · `could not resolve host` inside a container.

### 0.4 Signature instruments for Docker
| Instrument | Units | Lenses (Surface / Production / Under the hood) |
|---|---|---|
| **Host x-ray** (module home map) | all | — |
| **Vocabulary map** (Dockerfile → image → container → registry) | A0 | build/run commands / where it lives in CI-prod / OCI objects |
| **Build cache lab** | C1 | build output / CI minutes & image size / cache keys + layer stack |
| **Overlay2 trace** (read, copy-up, whiteout) | C1, F1 | file view / disk usage / lowerdir-upperdir-merged |
| **`docker run` call chain** | B2 | command / startup latency / dockerd→containerd→shim→runc→kernel |
| **Namespace lens** (host vs container view, toggle each namespace) | B1, H1 | `ps` inside / blast radius / namespaces + cgroups |
| **Stop timeline** (signals, PID 1, timeout) | D1, D2 | `docker stop` / lost requests during deploy / signal delivery in kernel |
| **Memory vs limit graph** | G1 | `docker stats` / OOM incidents / cgroup accounting, OOM killer |
| **CPU throttle timeline** | G2 | latency / p99 under quota / CFS quota & period |
| **Packet path** (host port → NAT → bridge → veth → container) | E1, E3 | `curl` / exposure / iptables/nftables rules ⚠ |
| **Network & DNS topology** | E2 | names / multi-service setups / embedded DNS |
| **Storage lifetimes** (stop, rm, rm -v, prune → what survives) | F1 | data / backups / volume driver & mountpoints |
| **Incident console** (logs, inspect, events, stats, history) | D2, D3, F2, F3, I1, capstone | — |

---

## Stages

Each stage: goal · deliverables · review gate. Nothing moves to the next stage until its gate passes.

### D0 — Research & capture environment
**Goal:** a verified knowledge base and a machine that produces the truth.
- `sources.yaml` for the whole module (official docs per area, OCI specs, kernel docs/man pages, moby/buildkit/containerd/runc repos, 1–2 books, real postmortems actually found). Title, URL, type, section, version, accessed date.
- Verify every ⚠ and every misconception "truth" in §0.2; write findings into `modules/docker/research/notes.md` with source ids.
- **Capture environment:** practicals on the shared capture host (Docker 19.03, cgroup v1) — **safe, non-destructive only**: our own `devcore-*` containers/images, resource-limited, cleaned up; never touch existing workloads, network rules or daemon config. Recorded outputs carry its version; behaviour that differs in current Docker (BuildKit, cgroup v2) comes from docs or a current Docker run inside a resource-limited sandbox container if needed ⚠. Not every concept needs a recorded run. **D0 finding:** 19.03 uses the legacy builder (BuildKit default only since 23.0) and cgroup v1, so C1 build output, cgroup v2 files (G1/G2) and multi-platform (C4) need a current Engine 29.x sandbox, or must be labelled "Docker 19.03 / cgroup v1".
- **Tally fixture**: working app + bad/good Dockerfile variants + Compose files.
- Capture script skeleton: `recorded/<unit>/capture.sh` → output files + `env.json`.
- **Gate:** every ⚠ resolved or explicitly scoped by version; Tally builds and runs in the capture env.

### D1 — Knowledge map, ladder and story
**Goal:** the module designed on paper before any UI.
- Final unit graph (`module.ts` draft): prereqs, curiosity links, cross-module edges (→ Kubernetes, → Python).
- **Ladder sheet** per unit: what L1/L2/L3/L4 each teach and the check for each rung.
- `glossary.yaml` complete for the module (every term: short, explain, why it exists, not-to-confuse, alternatives, unit, sources).
- Misconception inventory final (§0.2) with which Predict uses each.
- Tally story beats per unit (§0.1) and the capstone outline.
- Host x-ray map sketch with hotspot → unit mapping.
- **Gate:** review by one Docker newcomer (can follow the ladder sheets for A0, C1) and one experienced engineer (L4 and interview content is genuinely senior).

### D2 — A0 Orientation (newcomer benchmark)
**Goal:** someone who has never used Docker understands its job, vocabulary and alternatives.
- **L1:** the job in plain language (Tally works on one laptop, not another); vocabulary map instrument — click Dockerfile → watch an image built → start two containers from it → push/pull via a registry; every term a `Term`.
- **L2:** first real commands via `CommandAnatomy` (`docker build -t tally .`, `docker run -d -p 8000:8000 --name api tally`, `docker ps`, `docker logs`, `docker exec`), recorded outputs.
- **L3:** where Docker sits in a delivery pipeline (dev → CI build → registry → servers/Kubernetes); what goes wrong at that level (tags, registries, arch).
- **L4:** Landscape — VMs, Podman, containerd/nerdctl, LXC/Incus, Buildpacks, Nix/virtualenv, Kubernetes (complement); the OCI standards that make images portable across them.
- **Prove it:** 4 scenarios → Docker / VM / Podman / "no container needed", with justification checklist.
- **Gate:** newcomer learner test — after A0 they can explain image vs container vs registry and run Tally; experienced tester finds the Landscape accurate.

### D3 — C1 Build cache (depth benchmark) ★
**Goal:** the best unit on the platform; the template for "how deep is deep".
- **Situation:** recorded build log: one-line change in `app.py`, `pip install` re-runs (3.3 s for Tally's two packages; image 207 MB). Only recorded numbers are quoted.
- **L1:** what an image layer is; each Dockerfile instruction → a layer; why caching exists. Predict: "which steps re-run after changing app.py?" (M3).
- **L2:** Build cache lab — reorder lines, change files (`app.py`, `requirements.txt`, `.git/`, `README.md`), toggle `.dockerignore`; watch the invalidation **cascade**. Fix Tally's Dockerfile (copy requirements first). Common errors: huge build context, stale `apt-get update` (M4).
- **L3:** Production lens — CI minutes per week, image pull time across N servers, registry storage; ephemeral CI runners → cache export/import ⚠; image size budget. Break it ⚡: "fresh runner", "lockfile changed", "base image updated upstream".
- **L4:** Under-the-hood lens — cache key composition (parent + instruction + file checksums for COPY/ADD) ⚠; overlay2 trace (read, copy-up, whiteout → why `rm` later doesn't shrink, M2); content-addressed layers shared across images; BuildKit DAG, parallel stages, cache mounts; multi-stage builds as the structural fix. Decision lab: single-stage vs multi-stage vs slim/distroless final vs cache mounts (build time, size, attack surface, debuggability — recorded numbers).
- **Troubleshooting table** (5+ rows) and the **interview set** (cache rules, why rm doesn't shrink, multi-stage, CI caching, layer on disk, copy-up cost; follow-ups).
- **Prove it:** Node.js Dockerfile (new case) with an ordering bug + secret in an early layer.
- **Gate — the benchmark review:**
  1. Learner test with 5 people (2 newcomers after A0, 2 mid, 1 senior): placement probe, predictions before/after per rung, think-aloud notes.
  2. Expert technical review, claim by claim against sources.
  3. Quality bar (app-design §8) fully green.
  4. **Freeze**: the checklist, ladder depth and format usage of C1 become the standard for every unit after it.

### D4 — Process model: B1, B2, D1
**Goal:** "a container is a process" becomes the learner's reasoning tool.
- B1 Namespace lens: same Tally process from host and from inside; toggle pid/net/mnt/uts/user namespaces one at a time and watch what the container can see; cgroups intro.
- B2 `docker run` call chain trace with startup-time lens; L4: OCI runtime spec, shim's role (containers survive dockerd restart with live-restore ⚠).
- D1 Stop timeline: CMD form × signal handler × `--init` × stop timeout → who is PID 1, does SIGTERM arrive, 10 s → SIGKILL → exit 137 (M7, M8); L3: lost in-flight Tally imports during deploys; L4: PID 1 signal semantics in a PID namespace, zombie reaping, tini.
- **Gate:** quality bar; recorded runs confirm every timeline variant shown.

### D5 — Failure core: D2, D3, G1, G2 + first incidents
**Goal:** L3 troubleshooting fluency.
- D2 exit codes & restarts — Incident: "tally-worker restarts at night"; exit code table; restart policies & backoff; healthchecks.
- D3 logs — Incident: disk full; logging drivers, rotation ⚠.
- G1 Memory vs limit graph: big CSV import → limit line → OOM kill → `OOMKilled` in inspect (M16); L4 cgroup v2 accounting, page cache ⚠.
- G2 CPU throttle timeline: quota/period, p99 spikes at "low" CPU (M17); runtimes that size pools from host CPUs ⚠.
- Misconception resurfacing goes live (core S5).
- **Gate:** incident data reviewed by an experienced on-call engineer: "is this how it really goes?"

### D6 — Connectivity & data: E1–E3, F1–F3
- E1 packet path (bind 127.0.0.1 vs 0.0.0.0; `EXPOSE` vs `-p`, M10, M11).
- E2 topology & DNS (default vs user-defined network, M12).
- E3 incident: Postgres exposed (M13) ⚠.
- F1 storage lifetimes (M14); F2 permissions incident (UIDs, M15); F3 CRLF/shebang incident.
- Host x-ray module home goes live (core S6).
- **Gate:** quality bar per unit.

### D7 — Images & security: C2, C3, C4, H1, H2
- C2 image anatomy: manifest/config/layers, digests vs tags (M5), multi-arch index.
- C3 secrets & args (M6): `docker history` reveals the secret; `--mount=type=secret`.
- C4 multi-arch incident: `exec format error`; buildx, emulation cost.
- H1 security decision: root, capabilities, `--privileged`, docker.sock, rootless, seccomp/AppArmor (M15).
- H2 base image decision lab (M19).
- **Gate:** security content reviewed by someone with container-security experience.

### D8 — Compose & production: I1, J1
- I1 incident: startup order (M18), healthcheck-gated dependencies, app-level retries.
- J1 production readiness review: pin digests, scanning, SBOM, non-root, read-only rootfs, resource limits, logging — as a DecisionLab checklist applied to Tally; hand-off links to Kubernetes.
- **Gate:** quality bar.

### D9 — Capstone, interview drill, field guide
- **The Friday deploy** (module-level incident): new Tally release → API unreachable + worker OOM + slow rollback because of image size. Multiple causes, clues across units, incident clock, Senior replay.
- **Interview drill:** randomized, rung-tagged questions from every unit, follow-up chains, self-rating → rung profile.
- **Field guide** generated from all units' `errors:`/`symptoms:` (core S7).
- **Gate:** a senior engineer completes the capstone and drill and judges them interview-realistic; a newcomer who finished the module solves the capstone with the clue system.

### D10 — Module review & standard-setting
- Learner test #2 across the whole module (newcomer → senior).
- Retrospective: what took longest, what learners skipped, which instruments taught best, which formats were unused.
- Feed core S9: extract generic instruments, write `plan/module-authoring.md`.
- Record per-unit effort (research, capture, writing, sims, review) to plan future modules realistically.
- **Gate:** the authoring guide and quality bar are approved as the standard for module 2.

---

## Definition of done — Docker module
- All units pass the quality bar, including all four rungs with checks.
- Every shown output is recorded in the pinned environment; every claim is sourced; versions stated.
- Every misconception in §0.2 has a Predict, an explanation and a resurfacing point.
- Every error in §0.3 resolves in the field guide.
- Newcomer path: A0 → C1 → D1 → B1 → G1 → E1 → F1 completes without outside help.
- Senior path: placement probes route to L4; interview drill and capstone are rated realistic by a senior engineer.
