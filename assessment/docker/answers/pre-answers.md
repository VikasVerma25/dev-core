# Pre-assessment answer key

> Open only after all your pre-assessment answers are written down.

Each answer lists the **concept id** used in the tracker in [`../self-review.md`](../self-review.md), the points
that earn credit, and the source (a recording in `modules/docker/recorded/` or an id in `research/sources.yaml`).

---

### P1 · concept `A0.kernel` · 3 pts
- **Right:** a container is isolated. It has its own files, process list, network and hostname, and limits on CPU and
  memory.
- **Wrong:** there is no virtual hardware and no guest kernel. A container is an ordinary Linux process on the host
  kernel, isolated with namespaces and limited with cgroups. That's why it starts in milliseconds.
- **Limit (for the 3rd point):** the isolation is weaker than a VM's, because every container shares one kernel. A
  kernel bug or a privileged container can affect the host. And you can't run an OS that needs a different kernel
  (for example, Windows binaries in a Linux container).
- Sources: notes M1, docker-overview.

### P2 · concept `A0.kernel` · 1 pt
**b.** The image brings user-space files (the Debian userland), not a kernel. Every container uses the kernel of the
host it runs on.

### P3 · concept `A0.troubleshoot` · 2 pts
- **Outcome:** the second `docker run` fails, and the container does not start.
- **Reason:** both containers try to bind the same host IP address, protocol and port: `-p 8000:8000` means TCP 8000
  on all host addresses. (Different host addresses, or TCP vs UDP, would not conflict.)
- In the recording, the CLI printed `Bind for 0.0.0.0:8000 failed: port is already allocated` and exited with code
  **125** (code 125 means Docker itself failed, not your app).
- Source: `recorded/orientation/11-port-conflict.txt`.

### P4 · concept `A0.troubleshoot` · 4 pts
1. **Hypothesis:** the CLI can't reach the engine. Possible causes: the engine (dockerd, or Docker Desktop) is not
   running or has crashed; the CLI points at a different engine (a `DOCKER_HOST` variable or `docker context`); or your
   user isn't allowed to use the socket.
2. **Evidence:**
   - Check the engine's service status (for example `systemctl status docker`), or whether Docker Desktop is running.
   - Run `docker context ls` and `echo $DOCKER_HOST` to see where the CLI is pointing.
   - Read the error text: it names the socket or address the CLI tried.
   - A permission problem usually says "permission denied" rather than "cannot connect".
3. **Root cause:** whichever of these the evidence shows.
4. **Fix and prevention:** start the engine, or fix the context or the permissions. To prevent it, have the engine
   start on boot, and don't leave a stray `DOCKER_HOST` set in your shell profile.

Note: with Docker 29 the message reads `failed to connect to the docker API at …`
(`recorded/orientation/12-no-daemon.txt`). Older guides quote "Cannot connect to the Docker daemon".

### P5 · concept `C1.cascade` · 2 pts
- **Outcome:** `COPY . .` and `RUN pip install` run again.
- **Reason:** the copied files changed, so `COPY`'s cache key changed. Every later step builds on top of it, so those
  steps miss the cache too.
- `CMD` is not a build step at all; it only stores a setting in the image.
- Source: `recorded/build-cache/02-naive-after-app-edit.log`.

### P6 · concept `C1.ordering` · 3 pts
```dockerfile
FROM python:3.12-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install -r requirements.txt
COPY . .
CMD ["python", "app.py"]
```
- **Why:** dependencies change less often than code, so copy only the dependency list first and install. After that,
  an `app.py` edit invalidates only the final `COPY`.
- **3rd point:** a change to `requirements.txt` still reinstalls everything, which is correct. You may also add a
  `.dockerignore`.
- Source: `recorded/build-cache/04-ordered-after-app-edit.log`.

### P7 · concept `C1.cache-key` · 3 pts
- Each step's cache key combines:
  - the **parent** (everything before it);
  - the **instruction text**;
  - for `COPY`/`ADD`, a **checksum of the copied files**: contents and metadata, but not modification times.
- In P5, `pip install` re-ran because its **parent** changed (the `COPY . .` before it), not because of its own text.
- **3rd point:** `RUN` is keyed by its command string only. Docker never looks at what the command downloads.
- Sources: docker-build-cache-invalidation, notes "Cache keys".

### P8 · concept `C1.ci-cache` · 2 pts
- **Outcome:** every CI build misses the cache.
- **Reason:** CI runners usually start with an empty build cache, so there is nothing to reuse. The cache lives on the
  machine that did the build.
- The fix is to export the cache and import it on the next run (for example with `--cache-to`/`--cache-from` and a
  registry or the CI system's cache storage).
- Source: notes "CI cache export/import".

### P9 · concept `C1.cache-key` · 4 pts
- **Answer (2):**
  - The `RUN apt-get update` line is cached by its text, so later builds reuse an old package index.
  - The install step may then fail (packages removed from the mirror), or install versions older than you expect.
  - Combine the two steps: `RUN apt-get update && apt-get install -y curl`.
- **Follow-up (2):**
  - Use `--no-cache`, or `--no-cache-filter` for a specific stage.
  - Change the command (pin a version: `curl=<version>`), so the key changes on purpose.
  - Pin versions so builds are repeatable.
- Sources: notes M4, docker-build-best-practices.

### P10 · concept `D1.exit-codes` · 2 pts
- **137** = 128 + 9: the main process was ended by **SIGKILL**.
- `docker stop` sends SIGTERM, waits for the stop timeout (**10 s** by default on Linux), then sends SIGKILL. The app
  never exited on SIGTERM.
- Source: `recorded/pid1/01-exec-nohandler.txt` (10 s, 137).

### P11 · concept `D1.shell-form` · 3 pts
- **Shell form** runs `/bin/sh -c "python app.py"`. On Debian-based images that shell stays as PID 1, with Python as
  its child.
- On `docker stop`, SIGTERM goes to the shell, which doesn't pass it on. Python never sees it, so the container is
  killed after the timeout (recorded: 10 s, 137, even though the app had a handler).
- **Exec form** makes Python itself PID 1, so its handler runs. Recorded: 0 s, exit 0.
- **3rd point:** on Alpine, busybox `sh` replaces itself with the command, so shell form happened to work in the
  recording. Don't rely on that.
- Source: `recorded/pid1/03`, `04`, `05`.

### P12 · concept `D1.timeouts` · 4 pts
1. **Hypothesis:** the stop timeout (10 s by default) is shorter than a job (up to 25 s), so the worker is killed
   mid-job.
2. **Evidence:** the containers stopped during deploys end with `Exited (137)`, and the job logs stop with no
   "finished" line.
3. **Root cause:** the grace period is too short.
4. **Fix:** raise it above the longest job, using `docker stop -t 30`, `--stop-timeout`, or `stop_grace_period: 30s`
   in Compose. **Prevention:** make jobs safe to retry, or shorter, so a kill never leaves data half-done.

Source: notes M7, Pid1Unit L3.

### P13 · concept `D1.pid1-kernel` · 3 pts
- The kernel treats a namespace's PID 1 as its **init**.
- A signal reaches it only if PID 1 has **installed a handler** for that signal. The default actions ("terminate on
  SIGTERM") do not apply to it.
- From outside the container, only SIGKILL and SIGSTOP are forced through.
- **3rd point:**
  - PID 1 must also reap orphaned children ("zombies").
  - If PID 1 exits, the kernel kills every other process in the container.
- Sources: notes "PID 1 in a PID namespace", kernel pid_namespaces.

### P14 · concept `D1.init` · 4 pts
- **Answer (2):** `--init` runs a tiny init (tini, as `docker-init`) as PID 1, with your command as its child. The
  init forwards signals to that child and reaps zombies. Use it when your app can't be made PID 1-safe itself, or
  when it spawns subprocesses.
- **Follow-up (2):** no. It forwards signals only to its **direct child**.
  - **Recorded case 07:** shell form on Debian with `--init`. tini forwarded SIGTERM to `sh`, `sh` died, the container
    ended in 0 s with exit **143**, and the app's handler **never ran**.
  - The app still has to handle the signal, and exec form is still needed.
- Sources: `recorded/pid1/02`, `06`, `07`, notes "--init".

### P15 · concept `A0.when-not` · 1 pt
**No** is the expected answer. One script, one machine, and the runtime is already in place: Docker adds a daemon, an
image and a build step for no isolation or portability gain. A cron job running the script directly is simpler.
(**Yes** earns the point only if the justification names a real need, such as dependency conflicts or matching
production.)

### P16 · concept `C1.layers` · 3 pts
- **No.** Each layer stores what changed. Deleting in a later layer only adds a "whiteout" marker; the earlier layer,
  which holds the files, is still in the image.
- **Recorded:** after `pip install`, a separate `RUN rm -rf /root/.cache/pip` produced a 12.3 kB layer. The
  `pip install` layer was still 21.8 MB, and all three images were 207 MB.
- **Fix:** delete in the same `RUN` (or use `pip install --no-cache-dir`), or use a multi-stage build.
- Sources: notes M2, `recorded/build-cache/06-history-cleanup.txt`, `07-image-sizes.txt`.
