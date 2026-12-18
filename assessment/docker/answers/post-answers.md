# Post-assessment answer key

> Open only after all your post-assessment answers are written down.

Concept ids match the tracker in [`../self-review.md`](../self-review.md). **T** marks transfer items. A wrong
answer on a transfer item, when you got the matching pre-assessment item right, usually means the unit taught the
example rather than the idea.

---

### Q1 · `A0.kernel` · T · 3 pts
- **What's wrong:** an image has no kernel. "Based on Ubuntu 22.04" means the image holds Ubuntu's **user-space**
  files: libc, the shell, package manager, libraries. On a CentOS 7 host the container runs on **CentOS 7's kernel**.
  Any feature that depends on the kernel version comes from that host kernel.
- **What an image contains:** your app, its runtime and libraries, system packages, and settings such as the start
  command.
- **3rd point:** software that expects a newer kernel can fail on an old host, even though "it's in the image".
  Containers make user space portable, not the kernel.

### Q2 · `A0.image-vs-container` · T · 4 pts
1. **Hypothesis:** `docker restart` restarts the **existing container**, which was created from the **old image**.
   Building a new image doesn't change containers that already exist.
2. **Evidence:** compare `docker inspect -f '{{.Image}}' api` with `docker image inspect -f '{{.Id}}' api`. The IDs
   differ.
3. **Root cause:** the image is a template. A container is fixed to the image it was created from.
4. **Fix:** remove and re-create the container (`docker rm -f api`, then `docker run …`, or
   `docker compose up -d`, which re-creates it). **Prevention:** deploy by creating new containers from a tag or a
   digest, not by restarting old ones.

### Q3 · `A0.troubleshoot` · T · 4 pts
1. **Next:** `docker ps -a`. The container exited: a container lives only as long as its main process.
2. **Look for:** the exit code in the STATUS column, and what the process printed: `docker logs report`.
3. **Root causes, any two:**
   - the job finished normally (exit 0, which is expected for a batch job);
   - it crashed on startup, for example a missing file, missing config or bad argument (non-zero exit, and the error
     is in the logs);
   - the command isn't found or isn't executable;
   - it needed something interactive.
4. **Fix and prevention:** fix the cause shown in the logs. For long-running services, make sure the main process
   stays in the foreground.

### Q4 · `A0.when-not` · T · 2 pts
- a) **Docker Compose:** it defines several containers, their networks and their volumes in one file, for one machine.
- b) **An orchestrator such as Kubernetes:** it schedules containers across many machines and keeps the desired state
  (rolling updates, restarts after a machine fails). Compose doesn't do that across machines.

### Q5 · `C1.cascade` · T · 2 pts
- **Outcome:** `COPY . .`, `RUN npm ci` and `RUN npm run build` all run again.
- **Reason:** `README.md` is part of `.`, so `COPY`'s checksum changes, and every later step builds on it. Whether the
  file matters to the app is irrelevant: Docker compares files, not meaning.

### Q6 · `C1.ordering` + `C1.dockerignore` · T · 3 pts
```dockerfile
FROM node:22-slim
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build
CMD ["node", "dist/server.js"]
```
And a `.dockerignore`:
```
node_modules
.git
```
- **Why:** dependencies install from the lock file only, so code edits reuse the cached `npm ci`.
- `node_modules` is ignored because otherwise the local folder is copied over the one `npm ci` built, possibly with
  wrong-platform binaries, and any change to it invalidates `COPY . .`.
- `.git` is ignored because a new commit would otherwise invalidate `COPY . .` (recorded: `09b` vs `10b`).
- **3rd point:** `npm run build` still runs on every code change, which is correct. `.dockerignore` also keeps
  secrets and junk out of the image.

### Q7 · `C1.ordering` · T · 2 pts
- **Outcome:** `COPY package.json package-lock.json`, `npm ci`, `COPY . .` and `npm run build` all run again.
- **Reason:** the dependency files changed, so that `COPY` misses, and everything after it builds on it.
- This mirrors the recording `08-ordered-after-requirements-edit.log`.

### Q8 · `C1.base-image` · 4 pts
1. **What happened:** the `python:3.12-slim` **tag moved**. The publisher pushed a new image under the same tag, so
   Monday's build resolved it to a different digest (`9c1e…` instead of `5b5f…`). The OS packages differ because they
   come with that new base.
2. **Why the imported cache didn't help:** every step's key includes its parent, and the parent of everything is the
   `FROM` image. A new base digest means a new parent key for `WORKDIR`, which misses, and so does every step after it.
   The cache was there; it was keyed on the old base. (Recorded: `11b`, a tag moved upstream, every step after `FROM`
   rebuilt.)
3. **Confirm:** compare the resolved digests in the two logs (as given), or check `docker buildx imagetools inspect
   python:3.12-slim` against the digest recorded on Friday.
4. **Make it reproducible:** pin the digest, `FROM python:3.12-slim@sha256:5b5f…`, and update it on purpose (for
   example a bot opens a PR when a new digest appears). **Cost:** security fixes in the base arrive only when someone
   bumps the pin; and the pin must be updated deliberately, or it goes stale.

Scoring note: "the CI runner was fresh" earns nothing here. The question states the cache was imported and the digest
changed.

### Q9 · `C1.cache-key` · T · 3 pts
- **Why:** `RUN` is cached by its **command string**. The URL text didn't change, so the cached layer, with the old
  download, is reused.
- **Fixes, any two, with trade-offs:**
  - Put the version in the command (`…/tool/1.8.2/…`, or a build arg). Repeatable and explicit, but someone has to
    bump it.
  - `--no-cache` or `--no-cache-filter`. Always fresh, but slower, and builds stop being repeatable.
  - Verify a checksum. Safer, and it changes the key when you update it.
- **3rd point:** `latest` URLs make builds non-repeatable no matter what the cache does.

### Q10 · `C1.multistage` · T · 2 pts
- **Outcome:**
  - In the `api` stage, `COPY api/ .` and `go build` run again.
  - In the final stage, `COPY --from=api` runs again, and so does everything after it.
  - The **`web` stage is not affected**: `npm ci && npm run build` stays cached.
- **Reason:** BuildKit tracks dependencies between stages. A miss invalidates only the steps that build on the
  changed step. Independent stages keep their cache (and stages the target doesn't use are skipped).
- Source: notes M3 nuance.

### Q11 · `C1.cache-key` · 4 pts
- **Answer (2):** a `COPY` step is reused when there is a cached step with:
  - the same **parent** (identical earlier steps);
  - the same **instruction text**;
  - the same **checksum of the copied files**: their contents and metadata such as permissions. Modification times
    alone don't count.
- **Follow-up (2), any of these:**
  - **File metadata:** permissions or ownership differ (for example, an executable bit set on one machine). A file in
    `.git/` or a generated file may also differ even though the source files match.
  - **Different contexts:** their `.dockerignore` differs, or one has files the other ignores.
  - **A different parent:** a different resolved base digest, different build args, or a different earlier step.
  - **Different caches:** they're different machines, each with its own local cache, so one may simply never have
    built it.

### Q12 · `D1.shell-form` · T · 4 pts
1. **Hypothesis:** PID 1 is `/bin/sh` running `start.sh`, and `python worker.py` is its child. SIGTERM goes to the
   shell, which has no handler (no `trap`), so the kernel drops it (PID 1 rule). The worker never gets it, and after
   10 s Docker sends SIGKILL: exit 137.
2. **Evidence:** `docker exec <c> ps -o pid,args` (or `cat /proc/1/cmdline`) shows `sh` as PID 1.
3. **Root cause:** the script runs the worker as a child instead of replacing itself with it.
4. **Smallest fix:** `exec python worker.py` as the last line. The worker becomes PID 1 and its handler runs.
   Alternatively, `--init` plus a script that forwards signals, but `exec` is simpler.

Basis: recorded case `04` (`sh -c` on Debian stays PID 1). The script-file case follows the same rule but was not
recorded separately.

### Q13 · `D1.init` · T · 2 pts
- **Outcome:** no, the app's shutdown code does not run. Expect exit code **143**.
- **Reason:** tini forwards SIGTERM to its direct child, `sh`, which is no longer PID 1, so the signal's default
  action kills it. The container ends, and Python is killed without its handler running.
- Recorded: case `07`, 0 s, exit 143, handler did not run. Fast is not the same as graceful.

### Q14 · `D1.timeouts` · T · 3 pts
- **Image:** exec-form command so the consumer is PID 1 (or behind `--init`/`init: true`), and the consumer
  handles SIGTERM by finishing the current message and then exiting.
  ```dockerfile
  CMD ["python", "consumer.py"]
  ```
- **Compose:**
  ```yaml
  services:
    consumer:
      stop_grace_period: 45s
  ```
  Use a value above the longest message time, with some headroom.
- **3rd point:** a longer grace period makes deploys slower. If messages can take arbitrarily long, make processing
  safe to retry rather than relying only on the timeout.

### Q15 · `D1.exit-codes` · T · 1 pt
**a) 0.** The handler ran and the process exited with the code it chose. 143 would mean it was terminated by SIGTERM
without handling it, and 137 that it was killed. Recorded: case `03`, 0 s, exit 0.

### Q16 · `D1.zombies` · T · 4 pts
1. **What they are:** zombies. Each is a finished child process whose exit status no one collected (with `wait`).
2. **Why they pile up:** the service runs as PID 1 and never waits for its `ffmpeg` children. Each zombie keeps a
   process-table entry, so they accumulate until a process limit is hit and new `ffmpeg` processes can't start.
3. **Evidence:** `ps -o pid,ppid,stat,args`. The zombies have state `Z` and parent PID 1.
4. **Fixes:**
   - Run with `--init` (or `init: true`), so tini reaps them.
   - Have the service wait for its children (for example, Python's `subprocess.run`/`Popen.wait`).

### Q17 · `D1.pid1-kernel` + `D1.init` · 4 pts
- **Answer (2), every reason:**
  - **No handler as PID 1:** the app is PID 1 with no handler, so the kernel drops the signal.
  - **A shell wrapper is PID 1:** shell form, or a script without `exec`, so the shell receives the signal and doesn't
    forward it.
  - **The app expects a different signal:** fix that with `STOPSIGNAL`.
  - **The signal arrives but nothing happens in time:** the handler is installed but blocked or slow, and the timeout
    expires.
- **Follow-up (2):**
  - `--init` fixes the first case. It also fixes the second only when the child is the app itself.
  - It does **not** fix a shell wrapper: tini forwards to the shell, not to the grandchild (recorded case `07`).
  - It does not fix a wrong signal or a slow handler.

### Q18 · `D1.exit-codes` · T · 4 pts
- **billing, 0:** it handled the signal and exited cleanly. This is the healthy case.
- **search, 143** (128 + 15): SIGTERM's default action killed it. The signal reached a process that wasn't PID 1 and
  had no handler, typically because of `--init` or a wrapper, as in recorded cases `02` and `07`. It stopped quickly,
  but **no cleanup ran**.
- **mailer, 137** (128 + 9): nothing exited within the timeout, so Docker sent SIGKILL (recorded case `01`).
- **Investigate first:** mailer, because every deploy now waits the full timeout and kills it mid-work. Then search,
  because its shutdown code never runs.
- **4th point:** if a container exits with 137 *without* a `docker stop`, check
  `docker inspect -f '{{.State.OOMKilled}}'`. 137 also follows an out-of-memory kill (sources: notes M16; lab run
  `lab-host-exitcodes` on Docker 19.03.11, not re-recorded on 29.10.2).

### Q19 · `C1.ci-cache` · T · 3 pts
```bash
docker buildx build \
  --cache-from type=registry,ref=registry.example.com/app:buildcache \
  --cache-to   type=registry,ref=registry.example.com/app:buildcache,mode=max \
  -t registry.example.com/app:$GIT_SHA --push .
```
- **Where it lives:** in a registry, next to the image. The CI system's own cache storage or a shared directory
  (`type=local`) also work.
- **Conditions and trade-offs, any one:**
  - With Docker's default builder, the `registry` and `local` backends need the containerd image store; otherwise
    create a `docker-container` builder (`docker buildx create --use`).
  - `mode=min` (the default) exports only the final image's layers. `mode=max` also exports intermediate steps and
    earlier stages, which is needed for multi-stage builds but uploads more.
  - Exporting and importing take time and storage; parallel branches writing one cache ref overwrite each other, so use
    a ref per branch, or read from main's cache.
- Source: notes "CI cache export/import".

### Q20 · `C1.layers` · T · 4 pts
1. **Why:** each `RUN` adds a layer containing only what changed. The `purge` line adds a small layer that *marks*
   the files as deleted (whiteouts). The `apt-get install` layer below it still holds every byte, and the image ships
   all its layers.
2. **Confirm:** `docker history <image>` shows each line's layer size: a large one for `apt-get install`, a tiny one
   for `purge`. (Same pattern recorded for Tally: the `pip install` layer stayed 21.8 MB and the cleanup layer was
   12.3 kB, `recorded/build-cache/06-history-cleanup.txt`.)
3. **Root cause:** the cleanup ran in a different layer from the install.
4. **Fixes:**
   - **Multi-stage build:** compile in a `build` stage with `build-essential`, then copy only the binary into a fresh
     `debian:bookworm-slim` stage. The compiler is never in the final image. Trade-off: a longer Dockerfile; any
     runtime libraries the binary needs must be installed in the final stage.
   - **One `RUN`:** install, build and purge in the same `RUN`. Smaller, but the toolchain is reinstalled whenever
     that step re-runs, so you lose caching of the install step, and the line gets hard to read.
