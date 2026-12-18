// Interview drill: generated once from the units' Check questions and interview blocks.
// drill.test.ts checks that every item still matches its unit's text.
import type { Rung } from '../../src/engine/RungRail'

export interface DrillItem { unit: string; rung: Rung; kind: 'check' | 'interview'; q: string; a: string; followUps: { q: string; a: string }[] }

export const DRILL: DrillItem[] = [
  {
    "unit": "base-image-choice",
    "rung": 1,
    "kind": "check",
    "q": "Why does the base image choice matter for security, apart from size?",
    "a": "Every package in it is something that can have a vulnerability and must be patched. Recorded: python:3.12 has 469 Debian packages, slim 87.",
    "followUps": []
  },
  {
    "unit": "base-image-choice",
    "rung": 3,
    "kind": "check",
    "q": "Tally depends on a package that ships only manylinux wheels. What happens on python:3.12-alpine?",
    "a": "pip cannot use the manylinux wheel and tries to build from source, which needs compilers (or fails). Recorded: pip on alpine looks for musllinux wheels.",
    "followUps": []
  },
  {
    "unit": "base-image-choice",
    "rung": 4,
    "kind": "check",
    "q": "You pin FROM python:3.12-slim@sha256:… for reproducibility. What must you add?",
    "a": "A routine (bot or scheduled job) that bumps the digest when the base is updated, plus rebuilds. Docker's docs note that pinning opts you out of automatic security fixes.",
    "followUps": []
  },
  {
    "unit": "base-image-choice",
    "rung": 4,
    "kind": "interview",
    "q": "Alpine, slim or distroless for a Python service?",
    "a": "Default to slim (glibc, compatible wheels, small enough). Alpine when every dependency has musllinux wheels and you know musl's differences. Distroless for a smaller attack surface when the runtime version fits and you can debug without a shell. Build in a full image, copy into the runtime stage; rebuild regularly.",
    "followUps": [
      {
        "q": "Why is alpine sometimes slower to build for Python?",
        "a": "Missing wheels mean compiling from source."
      }
    ]
  },
  {
    "unit": "build-cache",
    "rung": 1,
    "kind": "check",
    "q": "Why did RUN pip install run again?",
    "a": "The layer below it changed, so it could not reuse its cached layer. Each step is cached on top of a specific parent layer. New parent, no cache.",
    "followUps": []
  },
  {
    "unit": "build-cache",
    "rung": 3,
    "kind": "check",
    "q": "Locally, editing app.py now rebuilds in seconds. In CI it still reinstalls dependencies on every run. Most likely cause?",
    "a": "Each CI job starts with an empty build cache. No cache, nothing to reuse. Persist the cache between jobs.",
    "followUps": []
  },
  {
    "unit": "build-cache",
    "rung": 4,
    "kind": "check",
    "q": "A teammate adds RUN rm -rf /root/.cache/pip as the last step to shrink the image. What happens to the image size?",
    "a": "It stays about the same (or grows slightly). A new layer records the deletion; earlier layers are immutable. Clean up in the same RUN or use multi-stage.",
    "followUps": []
  },
  {
    "unit": "build-cache",
    "rung": 4,
    "kind": "interview",
    "q": "How does Docker decide whether to use the cache for a step?",
    "a": "it walks the Dockerfile in order. For each step it looks for a cached layer built from the same parent layer with the same instruction. For COPY/ADD it also compares checksums of the files' contents and metadata (not mtime). For RUN it compares only the command string. A miss invalidates the later steps that build on it; independent stages of a multi-stage build can still hit the cache.",
    "followUps": [
      {
        "q": "So how do you force a fresh apt-get update?",
        "a": "Combine it with the install, pin versions, or build with --no-cache."
      }
    ]
  },
  {
    "unit": "build-cache",
    "rung": 4,
    "kind": "interview",
    "q": "Why doesn't rm in a later RUN shrink the image? How would you prove it?",
    "a": "Layers are immutable diffs; a delete is recorded as a marker in a new layer. You can prove it with docker history, which shows per-layer sizes, or by inspecting the layer archives.",
    "followUps": []
  },
  {
    "unit": "build-secrets",
    "rung": 1,
    "kind": "check",
    "q": "A Dockerfile does COPY id_rsa /root/.ssh/ and later RUN rm /root/.ssh/id_rsa. Who can read the key?",
    "a": "Anyone who can pull the image, by unpacking the layer from the COPY step. The later rm only hides it in the merged view.",
    "followUps": []
  },
  {
    "unit": "build-secrets",
    "rung": 3,
    "kind": "check",
    "q": "A token was passed as --build-arg to images pushed for months. You switch to --secret today. What else must happen?",
    "a": "Rotate the token: every old image still shows it in docker history. Fixing future builds does not change images already pushed and pulled.",
    "followUps": []
  },
  {
    "unit": "build-secrets",
    "rung": 4,
    "kind": "check",
    "q": "Which build leaves the token in no layer, no history entry and no config field?",
    "a": "RUN --mount=type=secret,id=api_token … with docker build --secret id=api_token,src=token.txt. Recorded: 0 in history, 0 in the config, 0 layers.",
    "followUps": []
  },
  {
    "unit": "build-secrets",
    "rung": 4,
    "kind": "interview",
    "q": "How do you use a private package token during a Docker build without leaking it?",
    "a": "BuildKit secret mounts: docker build --secret id=…,src=… and RUN --mount=type=secret,id=…. Not ARG (visible in history), not ENV (in the config), not COPY then rm (still in a layer). For git over SSH, --ssh with RUN --mount=type=ssh. If something already leaked, rotate it.",
    "followUps": [
      {
        "q": "Doesn't a multi-stage build solve this?",
        "a": "It keeps earlier stages out of the final image, but the secret still sits in the build cache and in any stage image you push; a secret mount avoids writing it at all."
      }
    ]
  },
  {
    "unit": "cpu-limits",
    "rung": 1,
    "kind": "check",
    "q": "A container with --cpus 0.5 runs two busy threads on a machine with many idle cores. What happens in each 100 ms period?",
    "a": "Both run at full speed for 25 ms, then both wait 75 ms. Two threads spend 50 ms of budget in 25 ms of wall time, then the container is throttled until the next period.",
    "followUps": []
  },
  {
    "unit": "cpu-limits",
    "rung": 3,
    "kind": "check",
    "q": "A Python API under --cpus 1 starts a process pool with os.cpu_count() workers on a 16-core host. Under load, p99 latency is terrible but average CPU is below the limit. Best first fix?",
    "a": "Size the pool to the CPU budget (about 1–2 workers), not to os.cpu_count(). 16 workers spend a 100 ms budget in about 6 ms, then all wait. Fewer workers spread the same budget over the period.",
    "followUps": []
  },
  {
    "unit": "cpu-limits",
    "rung": 4,
    "kind": "check",
    "q": "Two containers on an otherwise idle 8-core host: A has --cpus 1, B has --cpu-shares 512 and no quota. Both try to use 4 cores. What do they get?",
    "a": "A is capped at 1 CPU of time per period; B gets the rest, because shares only matter under contention. The quota is a hard ceiling. Shares are weights between competitors and limit nothing while cores are free.",
    "followUps": []
  },
  {
    "unit": "cpu-limits",
    "rung": 4,
    "kind": "interview",
    "q": "Latency spikes but CPU usage is low. What could a container limit have to do with it?",
    "a": "CFS bandwidth control: --cpus sets a quota per 100 ms period. Parallel bursts spend it early in the period and every thread waits until the next one, so latency jumps while average use stays low. Confirm with nr_throttled/throttled_time in cpu.stat. Fix by sizing thread pools to the quota, raising the quota to cover bursts, or relying on shares instead of a hard quota.",
    "followUps": [
      {
        "q": "Why does the app think it has all the host's CPUs?",
        "a": "The quota does not change the CPU count or affinity; only cpusets do. Some runtimes (Go 1.25+) read the cgroup limit; Python does not."
      }
    ]
  },
  {
    "unit": "crlf-entrypoint",
    "rung": 1,
    "kind": "check",
    "q": "exec /entrypoint.sh: no such file or directory — but the file exists. What is missing?",
    "a": "The interpreter named on the #! line (here \"/bin/sh\\\\r\"). The kernel cannot find the interpreter and reports the error against the script.",
    "followUps": []
  },
  {
    "unit": "crlf-entrypoint",
    "rung": 3,
    "kind": "check",
    "q": "Your team has Windows and Linux developers. What prevents this bug for everyone?",
    "a": "Commit a .gitattributes with *.sh text eol=lf. It travels with the repository, so every checkout gets LF scripts regardless of personal Git settings.",
    "followUps": []
  },
  {
    "unit": "crlf-entrypoint",
    "rung": 4,
    "kind": "check",
    "q": "A Go binary built on Ubuntu (dynamically linked against glibc) fails in an alpine image with 'no such file or directory', although it exists. Most likely cause?",
    "a": "Its dynamic loader (glibc's ld-linux) is not in the image, so execve fails with ENOENT. Like a missing #! interpreter. Build statically (CGO_ENABLED=0) or use a glibc-based image.",
    "followUps": []
  },
  {
    "unit": "crlf-entrypoint",
    "rung": 4,
    "kind": "interview",
    "q": "Container fails with exec …: no such file or directory, but the file is there.",
    "a": "Three suspects: CRLF in the shebang (od -c the first line), an interpreter missing from the image (#!/bin/bash on alpine), or a missing dynamic loader for a binary (ldd/file). All are execve ENOENT on a file other than the one named. Prevent CRLF with .gitattributes and a CI check.",
    "followUps": [
      {
        "q": "Why does sh entrypoint.sh work then?",
        "a": "sh reads the file itself; the shebang is just a comment to it, but each line keeps its \\r."
      }
    ]
  },
  {
    "unit": "published-ports-firewall",
    "rung": 1,
    "kind": "check",
    "q": "ufw denies 5432 on a server. A container runs with -p 5432:5432. Is Postgres reachable from the internet?",
    "a": "Yes: Docker redirects the traffic before ufw's rules see it. Docker's nat rule rewrites the destination, and the packet goes through FORWARD, not INPUT.",
    "followUps": []
  },
  {
    "unit": "published-ports-firewall",
    "rung": 3,
    "kind": "check",
    "q": "Which is the best fix for an internal Postgres published with -p 5432:5432?",
    "a": "Remove -p and put the API and Postgres on one Docker network. No published port, nothing to filter. The API reaches db:5432 by name.",
    "followUps": []
  },
  {
    "unit": "published-ports-firewall",
    "rung": 4,
    "kind": "check",
    "q": "You need 5432 published but reachable only from 10.0.0.0/8. Where and how?",
    "a": "DOCKER-USER: drop if the source is not 10.0.0.0/8 and the original destination port is 5432. DOCKER-USER runs before Docker's rules; conntrack matches the port the client used.",
    "followUps": []
  },
  {
    "unit": "published-ports-firewall",
    "rung": 4,
    "kind": "interview",
    "q": "Our firewall blocks a port, but a container on it is reachable from outside. Why?",
    "a": "Published ports are DNATed in the nat table and forwarded, so INPUT rules (ufw, firewalld zones on INPUT) never see them. Fix: don't publish internal services, bind to 127.0.0.1, or filter in DOCKER-USER, matching the original destination with conntrack because DNAT has already happened.",
    "followUps": [
      {
        "q": "Why did --dport 5432 in DOCKER-USER not work?",
        "a": "After DNAT the port is the container port."
      }
    ]
  },
  {
    "unit": "friday-deploy",
    "rung": 1,
    "kind": "check",
    "q": "The worker shows Exited (137). What does that tell you on its own?",
    "a": "It was killed with SIGKILL (128 + 9); check OOMKilled to know whether the kernel did it for memory. Recorded in the restarts unit: a container killed by hand also exits 137 with OOMKilled=false.",
    "followUps": []
  },
  {
    "unit": "friday-deploy",
    "rung": 3,
    "kind": "check",
    "q": "Which single check in CI would have caught the API outage before release?",
    "a": "Start the image with its real -p mapping and call /health from outside the container. From inside the container /health worked (recorded); only the outside call shows the 127.0.0.1 bind.",
    "followUps": []
  },
  {
    "unit": "friday-deploy",
    "rung": 4,
    "kind": "check",
    "q": "In the review, someone proposes 'no deploys on Fridays'. What is the stronger action?",
    "a": "Add the missing checks (outside health call, import under its limit, build-cache budget) and ship smaller changes. They catch these causes on any day; a calendar rule only moves the incident.",
    "followUps": []
  },
  {
    "unit": "friday-deploy",
    "rung": 4,
    "kind": "interview",
    "q": "Tell me about an incident with several causes.",
    "a": "Separate the symptoms, triage by user impact, and read each error exactly (\"reset\" vs \"refused\", OOMKilled vs 137). Fix forward or roll back for the outage first. Afterwards, turn each cause into an automated check and shrink release size.",
    "followUps": [
      {
        "q": "How did you know it wasn't one root cause?",
        "a": "Each symptom had its own direct evidence; nothing linked them except the release."
      }
    ]
  },
  {
    "unit": "image-anatomy",
    "rung": 1,
    "kind": "check",
    "q": "Which Dockerfile instructions add a filesystem layer?",
    "a": "Instructions that change files: RUN, COPY, ADD (and the base image's own layers). The rest only edit the config. RootFS.Layers listed two layers for this image.",
    "followUps": []
  },
  {
    "unit": "image-anatomy",
    "rung": 3,
    "kind": "check",
    "q": "Staging and production both run tally:latest, pulled at different times. How do you prove whether they run the same image?",
    "a": "Compare the image ID / digest each container runs. Digests identify content. The tag name says nothing about which push it came from.",
    "followUps": []
  },
  {
    "unit": "image-anatomy",
    "rung": 4,
    "kind": "check",
    "q": "Why does a digest guarantee the same image, layers and all?",
    "a": "It is a hash of the manifest, which contains the hashes of the config and every layer. Change any byte below and the digests up the chain change.",
    "followUps": []
  },
  {
    "unit": "image-anatomy",
    "rung": 4,
    "kind": "interview",
    "q": "What's the difference between an image tag, an image ID and a digest?",
    "a": "A tag is a mutable, human-friendly pointer in a repository. The image ID is the engine's local identifier (how it is computed depends on the image store). The repository digest is the hash of the manifest or index in a registry, which pins the exact content. Deploy by digest; use tags for discovery.",
    "followUps": [
      {
        "q": "Why might the same image have different digests in two registries?",
        "a": "If it was re-built or re-packaged (e.g. different compression or attestations), the manifest bytes differ."
      }
    ]
  },
  {
    "unit": "logs",
    "rung": 1,
    "kind": "check",
    "q": "Tally's API has run for 40 days with default settings. How much of its output is still on the server's disk?",
    "a": "All 40 days of it, in one JSON file per container. No rotation by default. The file only goes away when the container is removed.",
    "followUps": []
  },
  {
    "unit": "logs",
    "rung": 3,
    "kind": "check",
    "q": "You switch the daemon default to the local driver and restart dockerd. A week later the disk is full again. What did you miss?",
    "a": "The running containers kept json-file: they were never re-created. Daemon defaults apply only to containers created afterwards. Re-create them (docker compose up -d --force-recreate, or a redeploy).",
    "followUps": []
  },
  {
    "unit": "logs",
    "rung": 4,
    "kind": "check",
    "q": "Tally ships logs with a remote driver. During a log-backend outage, API latency climbs and requests time out. Most likely cause and fix?",
    "a": "Blocking delivery: writes to stdout wait for the driver. Use non-blocking mode with a buffer. The default mode blocks the app on logging back pressure. Non-blocking drops lines when the buffer is full instead.",
    "followUps": []
  },
  {
    "unit": "logs",
    "rung": 4,
    "kind": "interview",
    "q": "A host's disk fills up with no deploys. How do you find and fix it?",
    "a": "df/du to find the directory; docker system df -v for images, writable layers, volumes and build cache; container log files under /var/lib/docker/containers, which system df doesn't count. Fix: rotation (max-size/max-file) or the local driver, set as the daemon default and applied by re-creating containers; ship logs off the host.",
    "followUps": [
      {
        "q": "Why not just truncate the file?",
        "a": "It is a quick relief, but you lose evidence and it comes back. Fix the configuration."
      }
    ]
  },
  {
    "unit": "logs",
    "rung": 4,
    "kind": "interview",
    "q": "Blocking vs non-blocking log delivery?",
    "a": "Blocking (default) never drops lines but can stall the app when the driver is slow. Non-blocking keeps the app fast and drops lines when its buffer is full. Choose by what is worse for this service: lost lines or stalled requests.",
    "followUps": []
  },
  {
    "unit": "memory-limits",
    "rung": 1,
    "kind": "check",
    "q": "A container exits with 137. What tells you whether memory was the reason?",
    "a": "OOMKilled in docker inspect. It is set when the kernel's OOM killer killed a process in the container. 137 alone only says \"SIGKILL\".",
    "followUps": []
  },
  {
    "unit": "memory-limits",
    "rung": 3,
    "kind": "check",
    "q": "Monitoring shows the API container's cgroup memory usage at 99% of its limit all day, yet it is never OOM-killed and docker stats shows 40%. What is going on?",
    "a": "Most of the usage is page cache, which the kernel reclaims before it kills anything. The raw counter includes file cache; docker stats subtracts it. Alert on the working set or on OOM kills, not on the raw number.",
    "followUps": []
  },
  {
    "unit": "memory-limits",
    "rung": 4,
    "kind": "check",
    "q": "The worker runs imports in child processes. Nightly imports are sometimes missing, the container never restarts, and docker inspect shows OOMKilled=true. What is the full explanation?",
    "a": "The OOM killer killed a child import process; the main process survived and the job was lost. OOMKilled covers any process in the container. Check the parent's handling of a -9 return code and bound the import's memory.",
    "followUps": []
  },
  {
    "unit": "memory-limits",
    "rung": 4,
    "kind": "interview",
    "q": "What happens when a container hits its memory limit?",
    "a": "The kernel charges the container's memory, including page cache, to its cgroup. At the limit it reclaims what it can (clean cache); if that is not enough it OOM-kills a process in that cgroup, chosen by the kernel, not necessarily PID 1. If PID 1 dies the container exits with 137 and OOMKilled=true; if a child dies, the container may keep running with OOMKilled=true.",
    "followUps": [
      {
        "q": "The app has a try/except for MemoryError. Why didn't it fire?",
        "a": "The process is killed by SIGKILL; it never gets an exception."
      },
      {
        "q": "Why does usage look full but nothing dies?",
        "a": "Reclaimable page cache. Look at working set and OOM events."
      }
    ]
  },
  {
    "unit": "multi-arch",
    "rung": 1,
    "kind": "check",
    "q": "What does 'exec format error' mean when a container starts?",
    "a": "The program is compiled for a different CPU architecture than the host's. The kernel cannot execute that machine code (and no emulator is registered).",
    "followUps": []
  },
  {
    "unit": "multi-arch",
    "rung": 3,
    "kind": "check",
    "q": "An x86 CI runner must produce an arm64 image whose Dockerfile runs npm ci and a compile step. The build fails with exec format error. Options?",
    "a": "Add QEMU emulation to the builder, add an arm64 builder node, or cross-compile from the build platform. RUN executes target-platform programs; each option gives it a way to run or avoids running them.",
    "followUps": []
  },
  {
    "unit": "multi-arch",
    "rung": 4,
    "kind": "check",
    "q": "Why does FROM --platform=$BUILDPLATFORM in the build stage remove the need for emulation?",
    "a": "The compile steps run natively on the builder; only the output targets the other platform. The final stage just copies files in, which needs no execution of foreign code.",
    "followUps": []
  },
  {
    "unit": "multi-arch",
    "rung": 4,
    "kind": "interview",
    "q": "Our image works on Macs but fails in production with exec format error.",
    "a": "Architecture mismatch: arm64 image on amd64 servers. Confirm with docker image inspect -f '{{.Architecture}}' and imagetools inspect. Fix the pipeline: build in CI with --platform for the targets (multi-platform image), using emulation, native nodes or cross-compilation. Pin deployments to digests.",
    "followUps": [
      {
        "q": "Why did it run on the developer's Mac?",
        "a": "The Mac is arm64, the image was arm64."
      }
    ]
  },
  {
    "unit": "networking-basics",
    "rung": 1,
    "kind": "check",
    "q": "Tally's Dockerfile has EXPOSE 8000. You run docker run -d tally. Can a browser on another machine reach it on port 8000?",
    "a": "No, nothing is published without -p (or -P). EXPOSE is metadata. -p 8000:8000 publishes; -P publishes exposed ports on random host ports.",
    "followUps": []
  },
  {
    "unit": "networking-basics",
    "rung": 3,
    "kind": "check",
    "q": "Tally's Postgres runs on the production server with -p 5432:5432 so the API container can reach it. What is the risk, and the better setup?",
    "a": "Postgres is exposed to the network; don't publish it, put API and DB on one Docker network (or publish on 127.0.0.1 if the host needs it). Containers on a shared network reach each other without publishing. Publish only what outsiders must reach.",
    "followUps": []
  },
  {
    "unit": "networking-basics",
    "rung": 4,
    "kind": "check",
    "q": "curl localhost:8080 from the host gives 'connection reset by peer'. docker port shows 8080/tcp -> 0.0.0.0:8080. What do you check next?",
    "a": "Whether the app inside listens on 0.0.0.0 or only on 127.0.0.1. Published and forwarded, then reset at the container: the classic sign of an app bound to loopback.",
    "followUps": []
  },
  {
    "unit": "networking-basics",
    "rung": 4,
    "kind": "interview",
    "q": "The container is running but you can't reach the app. Walk me through it.",
    "a": "Is it published (docker port, docker ps PORTS)? On which host address (0.0.0.0 vs 127.0.0.1)? Is the request going to the right host port? Does the app answer inside the container (docker exec)? What address does it listen on (logs, ss -ltn inside)? Refused at the host: not published. Reset: published, but the app listens on loopback. Timeout: a firewall or routing in between.",
    "followUps": [
      {
        "q": "Does EXPOSE matter?",
        "a": "Only as documentation and for -P."
      }
    ]
  },
  {
    "unit": "networking-basics",
    "rung": 4,
    "kind": "interview",
    "q": "How does a container call a service on the host?",
    "a": "Not via localhost, which is the container itself. Use the host's address, --add-host host.docker.internal:host-gateway, or put the service in a container on the same network.",
    "followUps": []
  },
  {
    "unit": "orientation",
    "rung": 1,
    "kind": "check",
    "q": "You start two containers from the same image. Container 1 writes /tmp/note.txt. Can container 2 see the file?",
    "a": "No, each container has its own writable layer. The image is shared and read-only; writes go to a per-container layer. To share data, use a volume.",
    "followUps": []
  },
  {
    "unit": "orientation",
    "rung": 2,
    "kind": "check",
    "q": "You started Tally a minute ago, but docker ps shows nothing. What do you do first?",
    "a": "docker ps -a, then docker logs on the stopped container. ps only lists running containers. -a shows stopped ones and their exit code; logs show what the app printed before it died.",
    "followUps": []
  },
  {
    "unit": "orientation",
    "rung": 3,
    "kind": "check",
    "q": "Staging and production both run tally:latest, yet production behaves like last week's version. Most likely cause?",
    "a": "The tag pointed to different images when each environment pulled it. Tags move; each machine keeps the image it pulled. Deploy by digest (or immutable version tags) to know exactly what runs.",
    "followUps": []
  },
  {
    "unit": "orientation",
    "rung": 4,
    "kind": "check",
    "q": "An app needs a newer Linux kernel feature than your servers' kernel provides.",
    "a": "A virtual machine with the newer kernel. Only a VM (or a new host) gives you a different kernel.",
    "followUps": []
  },
  {
    "unit": "orientation",
    "rung": 4,
    "kind": "check",
    "q": "Security policy forbids a long-running root daemon on build machines.",
    "a": "Podman, or Docker in rootless mode. Podman needs no daemon and runs rootless by default; Docker also offers a rootless mode.",
    "followUps": []
  },
  {
    "unit": "orientation",
    "rung": 4,
    "kind": "check",
    "q": "A data analyst needs a different set of Python packages for one script on their laptop.",
    "a": "A virtual environment is enough. Only language packages differ. A container adds little here.",
    "followUps": []
  },
  {
    "unit": "orientation",
    "rung": 4,
    "kind": "check",
    "q": "Forty services on ten servers must restart automatically when they crash.",
    "a": "Kubernetes running container images. An orchestrator keeps the desired number of containers running across machines. You still build the images.",
    "followUps": []
  },
  {
    "unit": "orientation",
    "rung": 4,
    "kind": "interview",
    "q": "What is the difference between a container and a virtual machine?",
    "a": "A VM virtualizes hardware and runs its own kernel. A container is a process on the host kernel, isolated with namespaces and limited with cgroups. So containers start faster and use less memory, but they share the kernel: a kernel bug or a misconfiguration can break isolation. VMs are a stronger boundary.",
    "followUps": [
      {
        "q": "Can you run a Windows container on a Linux host?",
        "a": "No: containers need a kernel of the same kind. Docker Desktop runs Linux containers on macOS and Windows by running a Linux VM."
      }
    ]
  },
  {
    "unit": "orientation",
    "rung": 4,
    "kind": "interview",
    "q": "Image vs container?",
    "a": "An image is a read-only template (layers plus configuration). A container is a running instance of it with its own writable layer, process and network. One image, many containers.",
    "followUps": []
  },
  {
    "unit": "permissions",
    "rung": 1,
    "kind": "check",
    "q": "The worker runs as uid 1000. The bind-mounted host folder is owned by root, mode 755. Why does writing fail?",
    "a": "Only the owner (root) may write to a 755 folder, and uid 1000 is not the owner. 755 = owner read/write/execute, everyone else read/execute. The container user is \"everyone else\".",
    "followUps": []
  },
  {
    "unit": "permissions",
    "rung": 3,
    "kind": "check",
    "q": "A team 'fixes' the denied writes by adding --user root. What is the best response?",
    "a": "Keep the non-root user; chown the host folder to its uid (or use a named volume). It fixes the cause and keeps the container unprivileged.",
    "followUps": []
  },
  {
    "unit": "permissions",
    "rung": 4,
    "kind": "check",
    "q": "With userns-remap enabled, a container runs as root and writes to a bind mount. Who owns the new file on the host?",
    "a": "A high, unprivileged uid from the remap range, not 0. User namespaces map container uid 0 to a subordinate host uid.",
    "followUps": []
  },
  {
    "unit": "permissions",
    "rung": 4,
    "kind": "interview",
    "q": "A container gets Permission denied on a mounted folder. Walk me through it.",
    "a": "docker exec … id for the uid; ls -ln on the host folder for numeric owner and mode; compare. Check for :ro. Fix by aligning the numbers (chown to the image's uid, or --user to the folder's), or by using a named volume. Avoid root and 777. Mention SELinux labels (:z) on SELinux hosts and userns-remap as other causes.",
    "followUps": [
      {
        "q": "Why does ls inside show the folder but writing fails?",
        "a": "Read and execute are allowed to others; write is not."
      }
    ]
  },
  {
    "unit": "pid1-and-signals",
    "rung": 1,
    "kind": "check",
    "q": "Tally's worker runs as CMD [&quot;python&quot;, &quot;app.py&quot;] and has no special shutdown code. What happens on docker stop?",
    "a": "Nothing happens for 10 seconds, then it is killed (exit 137). As PID 1 without a SIGTERM handler, the signal is ignored. Docker waits out the timeout and sends SIGKILL.",
    "followUps": []
  },
  {
    "unit": "pid1-and-signals",
    "rung": 3,
    "kind": "check",
    "q": "The worker now handles SIGTERM, but finishing an import can take 25 seconds. Deploys still corrupt imports. Why?",
    "a": "Docker kills it after the 10-second grace period, mid-import. SIGKILL arrives at the timeout no matter what the handler is doing. Raise the stop timeout above the longest job, or make jobs resumable.",
    "followUps": []
  },
  {
    "unit": "pid1-and-signals",
    "rung": 4,
    "kind": "check",
    "q": "A teammate adds --init to fix slow stops. The Dockerfile uses CMD python app.py on python:3.12-slim. Stops are now instant. Is the import data safe?",
    "a": "No: sh gets SIGTERM and dies, killing Python before its handler runs. Exit 143 in 0 s, with no shutdown log line. Recorded on Docker 29. Use exec form.",
    "followUps": []
  },
  {
    "unit": "pid1-and-signals",
    "rung": 4,
    "kind": "interview",
    "q": "Why does docker stop take 10 seconds for some containers?",
    "a": "docker stop sends SIGTERM to PID 1 and waits (10 s by default) before SIGKILL. If PID 1 has no SIGTERM handler, the kernel ignores the signal because PID 1 gets no default signal actions in its namespace. Typical causes: the app never registers a handler, or shell-form CMD leaves sh as PID 1. Fixes: exec form, handle SIGTERM, or an init like --init/tini, and check the exit code: 137 means it was killed.",
    "followUps": [
      {
        "q": "Does --init alone make shutdown graceful?",
        "a": "Only if the app is its direct child and handles (or is fine with the default action of) SIGTERM."
      }
    ]
  },
  {
    "unit": "pid1-and-signals",
    "rung": 4,
    "kind": "interview",
    "q": "What do exit codes 137 and 143 mean?",
    "a": "128 + signal number: 137 = SIGKILL (9), e.g. stop timeout or out-of-memory kill; 143 = SIGTERM (15), the process was terminated by the polite signal without handling it.",
    "followUps": []
  },
  {
    "unit": "container-is-a-process",
    "rung": 1,
    "kind": "check",
    "q": "A teammate says: 'Each container boots its own small Linux, like a VM, just lighter.' Based on the recordings, what is wrong with that?",
    "a": "Nothing boots: the container is a host process with a private view, running on the host's kernel. The host sees python app.py in its own process list, and uname -r is the same kernel version inside and out.",
    "followUps": []
  },
  {
    "unit": "container-is-a-process",
    "rung": 3,
    "kind": "check",
    "q": "Tally's image has no shell or ps. It is using 100% CPU and you want to see which of its threads or child processes is busy, without rebuilding the image. What do you do?",
    "a": "Run a tools container with --pid=container:api and inspect from there. It joins Tally's PID namespace, so its tools see Tally's processes. Nothing changes in Tally's image.",
    "followUps": []
  },
  {
    "unit": "container-is-a-process",
    "rung": 4,
    "kind": "check",
    "q": "A security reviewer asks: 'If an attacker gets root inside the Tally container, are they root on the host?' What is the accurate answer for Docker's defaults?",
    "a": "Same UID 0 as the host, but with fewer privileges; host mounts, the Docker socket or --privileged can make it full host root. The namespaces and the reduced capability set are the walls. Each mount or added privilege opens one.",
    "followUps": []
  },
  {
    "unit": "container-is-a-process",
    "rung": 4,
    "kind": "interview",
    "q": "What is a container, at the operating-system level?",
    "a": "A normal process (or group of processes) on the host kernel, placed in its own namespaces (what it can see: processes, network, filesystem, hostname, IPC) and cgroups (how much CPU and memory it can use), started from an image's filesystem. No guest kernel. The host sees it in ps with a host PID; inside, it is PID 1.",
    "followUps": [
      {
        "q": "So how is Docker on a Mac a container?",
        "a": "Docker Desktop runs a Linux VM, and the containers are processes inside that VM."
      },
      {
        "q": "What is not isolated?",
        "a": "The kernel; by default the user IDs (no user namespace); anything you share with flags or mounts."
      }
    ]
  },
  {
    "unit": "container-is-a-process",
    "rung": 4,
    "kind": "interview",
    "q": "How do you debug a running container whose image has no shell?",
    "a": "Join its namespaces from a tools image: docker run -it --pid=container: --network=container: . Or work from the host, where its processes are visible with host PIDs.",
    "followUps": [
      {
        "q": "Why not just add the tools to the image?",
        "a": "Bigger image, more to patch, more for an attacker to use."
      }
    ]
  },
  {
    "unit": "production-hygiene",
    "rung": 1,
    "kind": "check",
    "q": "Look at the group in the after image's id output. What does it mean?",
    "a": "The user is not root, but its primary group is root, so it can use files that are group-writable by root. USER with only a uid leaves the root group; Docker's reference says the root group is used when there is no primary group. Use USER 10001:10001.",
    "followUps": []
  },
  {
    "unit": "production-hygiene",
    "rung": 3,
    "kind": "check",
    "q": "A critical OpenSSL CVE is announced. Which artefact answers fastest whether Tally is affected?",
    "a": "The SBOM stored for each released image. Recorded: the SBOM lists openssl among 107 packages; search it per release.",
    "followUps": []
  },
  {
    "unit": "production-hygiene",
    "rung": 4,
    "kind": "check",
    "q": "Which of these must be fixed in the image, because no run-time setting can fix it?",
    "a": "The app writes to /app/cache at startup, so it fails with a read-only root. Make it write to a tmpfs or volume path; the platform can only allow or refuse writes.",
    "followUps": []
  },
  {
    "unit": "production-hygiene",
    "rung": 4,
    "kind": "interview",
    "q": "Walk me through your production checklist for a container image.",
    "a": "Image: minimal base pinned by digest and rebuilt regularly, multi-stage build, no secrets, non-root user with its own group, a health check. Run time: read-only root, drop all capabilities, no-new-privileges, memory/CPU/PID limits, log rotation, bounded restarts. Pipeline: SBOM, scan with a failing threshold, signed or digest-referenced deploys.",
    "followUps": [
      {
        "q": "How do you prove it?",
        "a": "Show the inspect output and the SBOM from CI, not the Dockerfile."
      }
    ]
  },
  {
    "unit": "exit-codes-restarts",
    "rung": 1,
    "kind": "check",
    "q": "The worker finishes the night's imports and exits with code 0. It runs with --restart on-failure. What happens?",
    "a": "It stays exited with code 0. Recorded: RestartCount=0, Exited (0). Exit 0 tells Docker the work is done.",
    "followUps": []
  },
  {
    "unit": "exit-codes-restarts",
    "rung": 3,
    "kind": "check",
    "q": "The API container has a HEALTHCHECK and --restart always. At 02:00 it starts failing health checks but the process stays up. What does Docker Engine do?",
    "a": "Marks it unhealthy and keeps it running; something else must act. Health is reported in docker ps and inspect, and as an event. An orchestrator or your monitoring has to react.",
    "followUps": []
  },
  {
    "unit": "exit-codes-restarts",
    "rung": 4,
    "kind": "check",
    "q": "A worker crashes 15 seconds into each run (exit 1) under --restart always. Over an hour, roughly how often does it restart?",
    "a": "About every 15 seconds, all hour. Runs of 10 s or more reset the backoff. So about 240 restarts an hour, each redoing 15 s of work.",
    "followUps": []
  },
  {
    "unit": "exit-codes-restarts",
    "rung": 4,
    "kind": "interview",
    "q": "A container keeps restarting. How do you find out why?",
    "a": "docker ps -a for the status and last exit code; docker inspect for ExitCode, OOMKilled, RestartCount, StartedAt and FinishedAt; docker logs (all runs of the container); docker events for the start/die timeline. Then interpret the code: 1 is the app's choice, 137 a SIGKILL (out of memory or a stop timeout), 125 to 127 Docker could not start it.",
    "followUps": [
      {
        "q": "Would you just raise the restart limit?",
        "a": "No. Restarts hide the cause and repeat the damage; fix the cause or let it stay down and alert."
      }
    ]
  },
  {
    "unit": "exit-codes-restarts",
    "rung": 4,
    "kind": "interview",
    "q": "always vs unless-stopped?",
    "a": "Both restart on any exit. The difference is a container you stopped by hand: always brings it back when the daemon restarts; unless-stopped leaves it stopped.",
    "followUps": []
  },
  {
    "unit": "docker-run-trace",
    "rung": 1,
    "kind": "check",
    "q": "Which program asks the Linux kernel to create the container's namespaces and cgroups?",
    "a": "runc. runc reads the container's configuration and creates the namespaces, cgroups and process, then exits.",
    "followUps": []
  },
  {
    "unit": "docker-run-trace",
    "rung": 2,
    "kind": "check",
    "q": "Tally's deploy now fails with: docker: Error response from daemon: failed to set up container networking: driver failed programming external connectivity … Bind for 0.0.0.0:8000 failed: port is already allocated (exit 125). Which layer refused it, and where do you look?",
    "a": "dockerd, while setting up networking: something on the host already holds port 8000. \"Error response from daemon\" with no runtime part, exit 125. Look for the other container or program on that host port (recorded in the orientation unit).",
    "followUps": []
  },
  {
    "unit": "docker-run-trace",
    "rung": 3,
    "kind": "check",
    "q": "Ops must upgrade Docker from 29.10.1 to 29.10.2 on the server running Tally, and want no downtime. What makes that possible?",
    "a": "Enable live-restore beforehand; containers keep running while dockerd restarts. A patch upgrade (29.10.x) is exactly what live restore supports. A major upgrade is not.",
    "followUps": []
  },
  {
    "unit": "docker-run-trace",
    "rung": 4,
    "kind": "check",
    "q": "During an incident, dockerd is restarted (live-restore enabled). Afterwards docker ps still shows Tally running with the same PID. Why did the app survive?",
    "a": "Its parent is the containerd-shim, not dockerd, so restarting dockerd does not touch it. The shim holds the process and its exit status; the daemon reconnects to it on start.",
    "followUps": []
  },
  {
    "unit": "docker-run-trace",
    "rung": 4,
    "kind": "interview",
    "q": "Walk me through what happens when you run docker run.",
    "a": "The CLI parses flags and calls the Engine API. dockerd validates the request, pulls the image if it is missing, prepares the filesystem (snapshot of the image layers plus a writable layer) and networking, then asks containerd to create the container. containerd starts a shim, which runs runc with an OCI bundle. runc creates the namespaces and cgroups, starts the process as PID 1 and exits; the shim stays as the parent.",
    "followUps": [
      {
        "q": "Where would 'executable file not found' come from?",
        "a": "runc, during create: the image lacks the command. Exit 127."
      },
      {
        "q": "What happens to containers if dockerd crashes?",
        "a": "Stopped by default; kept running with live-restore."
      }
    ]
  },
  {
    "unit": "docker-run-trace",
    "rung": 4,
    "kind": "interview",
    "q": "A container exits with 125, another with 127, another with 3. What does each tell you?",
    "a": "125: Docker failed before the container ran (flags, image, daemon rules, host networking). 127: the command was not found in the image. 3: the app ran and chose to exit with 3; read its logs.",
    "followUps": []
  },
  {
    "unit": "container-security",
    "rung": 1,
    "kind": "check",
    "q": "Why is mounting docker.sock into a container equivalent to giving it root on the host?",
    "a": "It can ask the root daemon to start a container that mounts the host filesystem. Recorded: a second container read /work/marker.txt from the host.",
    "followUps": []
  },
  {
    "unit": "container-security",
    "rung": 3,
    "kind": "check",
    "q": "A monitoring tool only needs to list containers and read their CPU and memory use. Safest way to give it that?",
    "a": "A filtering proxy in front of the socket that only allows read-only list/stats calls, or reading cgroup files. The raw socket allows any API call, including creating containers.",
    "followUps": []
  },
  {
    "unit": "container-security",
    "rung": 4,
    "kind": "check",
    "q": "Recorded: the default CapEff is a80425fb, with --privileged 3fffffffff. What does that difference mean?",
    "a": "Default keeps 14 capabilities; privileged has every capability the kernel defines, including SYS_ADMIN. Each bit is one capability; SYS_ADMIN alone allows mounting filesystems (recorded).",
    "followUps": []
  },
  {
    "unit": "container-security",
    "rung": 4,
    "kind": "interview",
    "q": "Is a container a security boundary?",
    "a": "Partly. Namespaces, cgroups, dropped capabilities, seccomp and AppArmor/SELinux make a default container much weaker than host root, but it shares the host kernel, and common shortcuts remove the boundary entirely: docker.sock, --privileged, host mounts, added capabilities. For untrusted code, add user namespaces or rootless mode, or a VM.",
    "followUps": [
      {
        "q": "What would you check first in a compose file?",
        "a": "Socket mounts, privileged, cap_add, host network/PID, host path mounts, the user."
      }
    ]
  },
  {
    "unit": "service-discovery",
    "rung": 1,
    "kind": "check",
    "q": "The API and db were both started with plain docker run (no --network). Why does 'db' not resolve?",
    "a": "They are on the default bridge, which has no name resolution. Create a network (docker network create), and start both containers with --network on it.",
    "followUps": []
  },
  {
    "unit": "service-discovery",
    "rung": 3,
    "kind": "check",
    "q": "After a deploy, the API logs 'Name or service not known: db' for 20 seconds, then works. What happened?",
    "a": "The API started before the db container existed on the network. The name appears when db is running on the network. Retry on startup, or wait for db to be ready (the Compose startup unit).",
    "followUps": []
  },
  {
    "unit": "service-discovery",
    "rung": 4,
    "kind": "check",
    "q": "Inside a container on devcore-net, nslookup db works. Inside a container on the default bridge, the same command fails. Why?",
    "a": "Only user-defined networks use the embedded DNS server, and it answers for containers on the asker's networks. The default bridge has no name resolution; on user-defined networks 127.0.0.11 answers for names on those networks.",
    "followUps": []
  },
  {
    "unit": "service-discovery",
    "rung": 4,
    "kind": "interview",
    "q": "Container A can't reach container B by name. How do you debug it?",
    "a": "Are both on the same user-defined network (docker inspect, docker network inspect)? Not the default bridge? Is B running? Inside A: cat /etc/resolv.conf (127.0.0.11?), nslookup B. A DNS error means name or network membership; a timeout by IP means separate networks; \"connection refused\" means B is reachable but nothing listens on that port.",
    "followUps": [
      {
        "q": "Why not use the IP?",
        "a": "It is assigned at start and can change; the name follows the container."
      }
    ]
  },
  {
    "unit": "compose-startup-order",
    "rung": 1,
    "kind": "check",
    "q": "What does depends_on: [db] guarantee?",
    "a": "The db container has been started before api starts. Order only. Recorded: api still could not reach db:5432.",
    "followUps": []
  },
  {
    "unit": "compose-startup-order",
    "rung": 3,
    "kind": "check",
    "q": "Tally's api waits for db with service_healthy. In production, Postgres restarts at 3 a.m. What happens?",
    "a": "Nothing in depends_on helps; the api must reconnect by itself (or crash and be restarted). depends_on is applied when Compose starts services, not when a dependency dies later.",
    "followUps": []
  },
  {
    "unit": "compose-startup-order",
    "rung": 4,
    "kind": "check",
    "q": "Your db health check is pg_isready. Migrations run in a separate one-off service. How should api wait?",
    "a": "db: service_healthy and migrate: service_completed_successfully. Each condition matches what the dependency is: a server that becomes ready, a job that must finish.",
    "followUps": []
  },
  {
    "unit": "compose-startup-order",
    "rung": 4,
    "kind": "interview",
    "q": "The api sometimes fails on docker compose up. How do you fix it?",
    "a": "depends_on only orders starts. Add a health check on the database and condition: service_healthy, and make the app retry its connection with a back-off, because readiness can also be lost after startup.",
    "followUps": [
      {
        "q": "Does Docker restart an unhealthy container?",
        "a": "Not by itself: Docker Engine reports the status; the restart policy reacts to the process exiting."
      }
    ]
  },
  {
    "unit": "data-persistence",
    "rung": 1,
    "kind": "check",
    "q": "Which of these deletes the data a container wrote to its own filesystem (no volume)?",
    "a": "docker rm (or a deploy that recreates the container). The writable layer belongs to the container and is deleted with it.",
    "followUps": []
  },
  {
    "unit": "data-persistence",
    "rung": 3,
    "kind": "check",
    "q": "A Compose file runs a database image that declares VOLUME for its data directory, with no volume entry. After docker compose down and up, the data is gone. Why?",
    "a": "The new container got a new anonymous volume; the old one is orphaned (or removed). Anonymous volumes have random names, so nothing reconnects them. Mount a named volume at the data directory.",
    "followUps": []
  },
  {
    "unit": "data-persistence",
    "rung": 4,
    "kind": "check",
    "q": "Version 2 of an image adds /app/config/new.yml. Containers mount a named volume at /app/config that was first used with version 1. Is new.yml there?",
    "a": "No: the image is copied in only when the volume is empty. The volume already holds v1 files, so nothing is copied. Ship defaults elsewhere, or migrate them explicitly.",
    "followUps": []
  },
  {
    "unit": "data-persistence",
    "rung": 4,
    "kind": "interview",
    "q": "Volumes vs bind mounts: when do you use which?",
    "a": "Named volumes for data Docker should own (databases, uploads): portable, created on demand, filled from the image on first use, backed up via a helper container. Bind mounts when the host must see or provide the files: source code in development, config files, sockets. tmpfs for scratch and secrets that must not hit disk (it can still be swapped).",
    "followUps": [
      {
        "q": "Why did a bind mount make my app's files disappear?",
        "a": "It hides the image's directory at that path."
      }
    ]
  },
  {
    "unit": "why-containers",
    "rung": 1,
    "kind": "check",
    "q": "Why did Bob's install fail although nobody changed the code?",
    "a": "His machine provides Python 3.7, and Flask 3.0.3 requires Python 3.8 or newer. pip says so: \"Requires-Python >=3.8\". The environment, not the code, differed.",
    "followUps": []
  },
  {
    "unit": "why-containers",
    "rung": 3,
    "kind": "check",
    "q": "Tally's image works on every laptop but fails on a new ARM server with exec format error. Why didn't the image prevent this?",
    "a": "An image contains binaries for one CPU architecture (unless it is multi-platform); the kernel and CPU come from the host. See the multi-arch unit: an arm64 image on amd64 failed with exactly that error.",
    "followUps": []
  },
  {
    "unit": "why-containers",
    "rung": 4,
    "kind": "check",
    "q": "A customer wants to run untrusted code from many of their own customers on one host. Containers or VMs?",
    "a": "VMs (or containers inside per-tenant VMs): mutually untrusted tenants need a stronger boundary than a shared kernel. A kernel bug crosses every container on that kernel; a VM boundary does not share it.",
    "followUps": []
  },
  {
    "unit": "why-containers",
    "rung": 4,
    "kind": "interview",
    "q": "Why did containers win for shipping applications?",
    "a": "They package the application with its userland (runtime, libraries) as an image that is built once and runs the same on laptops, CI and servers, and they start as ordinary processes on the host kernel, so they are fast and cheap. The OCI specifications made images and runtimes portable between tools.",
    "followUps": [
      {
        "q": "What doesn't an image make reproducible?",
        "a": "The kernel, the CPU architecture, run-time configuration and external services."
      }
    ]
  }
]
