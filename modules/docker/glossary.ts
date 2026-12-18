import type { GlossaryEntry } from '../../src/shell/types'

// Docker vocabulary. Every term a unit uses must be here (see content.test.ts).
export const glossary = {
  dockerfile: {
    term: 'Dockerfile',
    short: 'A text file of instructions for building an image.',
    explain:
      'Each line is an instruction: which base image to start from (FROM), which files to copy in (COPY), which commands to run (RUN), and how a container should start (CMD). docker build reads it top to bottom.',
    why: 'Writing the build down as code makes it repeatable and reviewable, instead of a list of manual setup steps.',
    unit: 'build-cache',
    sources: ['dockerfile-reference'],
  },
  image: {
    term: 'Image',
    short: 'A read-only package of a filesystem plus settings that containers are started from.',
    explain:
      'An image holds the user-space files an app needs (language runtime, libraries, system packages, your code) and settings such as the start command. It contains no kernel: containers run on the host\'s kernel. It never changes once built; you build a new image instead.',
    why: 'One artifact that runs the same on a laptop, in CI and on servers removes "works on my machine" differences.',
    notToConfuse: 'A container is a running instance of an image. One image can start many containers.',
    unit: 'image-anatomy',
    sources: ['oci-image-spec', 'docker-storage-overview'],
  },
  layer: {
    term: 'Layer',
    short: 'One set of filesystem changes inside an image.',
    explain:
      'Instructions that change files (COPY, ADD, RUN) each add a layer that stores only what changed. An image is a stack of layers; layers are shared between images that have them in common.',
    why: 'Storing changes instead of full copies saves disk and network, and lets builds reuse unchanged steps.',
    unit: 'build-cache',
    sources: ['docker-storage-overview', 'oci-image-spec'],
  },
  'build-cache': {
    term: 'Build cache',
    short: 'Stored results of earlier build steps that Docker can reuse.',
    explain:
      'When a step would produce the same result as before (same layer below, same instruction, same copied files), Docker reuses the stored layer instead of running the step again. The first step that cannot be reused forces every later step that builds on it (in the same stage) to run.',
    why: 'Rebuilding only what changed turns minutes of work into seconds.',
    unit: 'build-cache',
    sources: ['docker-build-cache-invalidation'],
  },
  'build-context': {
    term: 'Build context',
    short: 'The files sent to the builder when you run docker build.',
    explain:
      'Usually the current folder. COPY and ADD can only use files from it. A .dockerignore file excludes paths such as .git/ or node_modules/.',
    why: 'The builder may run somewhere else (another machine, a container), so it gets its own copy of the files it is allowed to use.',
    unit: 'build-cache',
    sources: ['dockerfile-reference', 'docker-build-best-practices'],
  },
  dockerignore: {
    term: '.dockerignore',
    short: 'A file listing paths to leave out of the build context.',
    explain:
      'Works like .gitignore. Leaving out .git/, caches and local data makes the context smaller and stops irrelevant changes from invalidating COPY steps.',
    why: 'Without it, every commit or local file change can bust the cache and bloat the image.',
    unit: 'build-cache',
    sources: ['dockerfile-reference'],
  },
  'multi-stage': {
    term: 'Multi-stage build',
    short: 'A Dockerfile with several FROM stages, where only the last one ships.',
    explain:
      'You build in one stage with compilers and build tools, then copy only the finished output into a small final stage. Everything left behind in earlier stages is not in the final image.',
    why: 'Build tools and caches are needed to build, not to run. Leaving them out makes images smaller and safer.',
    unit: 'build-cache',
    sources: ['docker-build-best-practices', 'dockerfile-reference'],
  },
  buildkit: {
    term: 'BuildKit',
    short: 'The engine that runs docker build in current Docker versions.',
    explain:
      'It has been the default builder on Linux since Docker Engine 23.0. It builds independent stages in parallel, skips unused stages, and supports cache and secret mounts.',
    why: 'The older builder ran steps strictly one by one and had no safe way to pass secrets or share caches.',
    unit: 'build-cache',
    sources: ['docker-buildkit', 'docker-relnotes-23'],
  },
  container: {
    term: 'Container',
    short: 'A running process started from an image, isolated from other processes on the same machine.',
    explain:
      'It is an ordinary Linux process that the kernel gives its own view of files, network, process list and hostname, plus limits on CPU and memory. There is no separate kernel inside: the image may contain a Linux distribution\'s files, but every container uses the host\'s kernel.',
    why: 'Isolation without a full virtual machine: starts in moments and uses little overhead.',
    notToConfuse: 'A virtual machine runs its own kernel on emulated hardware. A container shares the host kernel.',
    unit: 'container-is-a-process',
    sources: ['man-namespaces', 'docker-resource-constraints'],
  },
  registry: {
    term: 'Registry',
    short: 'A server that stores images so they can be pushed and pulled.',
    explain:
      'Docker Hub is the default public registry; companies also run private ones. docker push uploads an image, docker pull downloads it.',
    why: 'Images built in one place (CI) need to reach the machines that run them.',
    unit: 'image-anatomy',
    sources: ['oci-distribution-spec'],
  },
  tag: {
    term: 'Tag',
    short: 'A human-readable name for an image version, like python:3.12-slim.',
    explain:
      'The part after the colon. Tags can be moved to point at a different image at any time; latest is simply the tag used when you do not name one.',
    why: 'People need readable names; machines need exact ones (see digest).',
    notToConfuse: 'latest does not mean newest. It is only the default tag name.',
    unit: 'image-anatomy',
    sources: ['docker-cli-image-tag'],
  },
  digest: {
    term: 'Digest',
    short: 'An exact, unchangeable ID of image content, like sha256:5b5f…',
    explain:
      'It is computed from the content itself, so the same digest always means the same bytes. Pinning a digest guarantees you run exactly what you tested.',
    why: 'Tags can move; digests cannot.',
    unit: 'image-anatomy',
    sources: ['oci-image-spec'],
  },
  'docker-engine': {
    term: 'Docker Engine',
    short: 'The background service (dockerd) that builds images and runs containers.',
    explain:
      'The docker command you type is a client that sends requests to the engine. The engine uses containerd and runc underneath to actually start containers.',
    why: 'Separating client and service lets one engine serve many tools and run containers that keep going after the command exits.',
    unit: 'docker-run-trace',
    sources: ['docker-install-ubuntu'],
  },
  'docker-cli': {
    term: 'Docker CLI',
    short: 'The docker command-line tool you type commands into.',
    explain: 'It turns commands like docker run into API calls to Docker Engine, which may be on your machine or elsewhere.',
    why: 'A thin client keeps the heavy work in one long-running service.',
    unit: 'docker-run-trace',
    sources: ['docker-cli-run'],
  },
  'docker-desktop': {
    term: 'Docker Desktop',
    short: 'An app for macOS and Windows that runs Docker Engine inside a small Linux virtual machine.',
    explain:
      'Containers need a Linux kernel. On macOS and Windows, Docker Desktop provides one in a lightweight VM and connects your docker command to it.',
    why: 'Lets developers on non-Linux machines run Linux containers.',
    sources: ['docker-desktop-windows-install'],
  },
  volume: {
    term: 'Volume',
    short: 'Storage managed by Docker that lives outside any container.',
    explain:
      'Data written to a volume survives when the container is removed and can be attached to a new container. Databases in containers should keep their data in a volume.',
    why: "A container's own writable layer is deleted with the container.",
    notToConfuse: 'A bind mount maps a specific host folder into the container instead.',
    unit: 'data-persistence',
    sources: ['docker-storage-overview'],
  },
  'bind-mount': {
    term: 'Bind mount',
    short: 'A host file or folder made visible inside a container.',
    explain: 'Changes are seen on both sides immediately. Handy for development (live code), risky in production because the container can modify host files.',
    why: 'Share files between host and container without copying.',
    unit: 'data-persistence',
    sources: ['docker-storage-overview'],
  },
  capability: {
    term: 'Capability',
    short: 'One slice of root\'s power in Linux, such as mounting filesystems (SYS_ADMIN) or binding low ports (NET_BIND_SERVICE).',
    explain:
      'Linux splits what root may do into about 40 capabilities. Docker starts containers with 14 of them; --cap-drop and --cap-add change the set, and --privileged grants all.',
    why: 'A process can keep only the powers it needs, so a compromise gains less.',
    unit: 'container-security',
    sources: ['docker-engine-run', 'man-capabilities'],
  },
  sbom: {
    term: 'SBOM',
    short: 'Software Bill of Materials: a machine-readable list of every package inside an image, with versions.',
    explain:
      'BuildKit generates one with docker buildx build --sbom=true, as a JSON document in the SPDX format (by default using a Syft-based scanner). Scanners match it against vulnerability databases.',
    why: 'When a new vulnerability is announced, you can search the SBOMs instead of inspecting every image.',
    unit: 'production-hygiene',
    sources: ['docker-sbom-attestations', 'lab-dind29-production'],
  },
  entrypoint: {
    term: 'Entrypoint',
    short: 'The program a container runs as its main process (PID 1), set by ENTRYPOINT in the Dockerfile.',
    explain:
      'ENTRYPOINT names the executable; CMD supplies default arguments (or the whole command if there is no ENTRYPOINT). Often it is a small shell script that prepares the environment and then execs the app.',
    why: 'It defines what "running the image" means, so everyone starts the app the same way.',
    notToConfuse: 'CMD is easy to override with arguments to docker run; ENTRYPOINT needs --entrypoint.',
    unit: 'crlf-entrypoint',
    sources: ['dockerfile-reference'],
  },
  network: {
    term: 'Network',
    short: 'A virtual network that containers attach to so they can talk to each other.',
    explain:
      'Containers on the same user-defined network can reach each other by name through Docker\'s built-in DNS. Each container gets its own network stack and IP address.',
    why: 'Services need to talk to each other without hard-coding IP addresses.',
    unit: 'service-discovery',
    sources: ['docker-network-overview', 'docker-network-bridge'],
  },
  'port-publishing': {
    term: 'Port publishing',
    short: 'Making a container port reachable through a port on the host (-p 8080:80).',
    explain:
      'Traffic to the host port is forwarded to the container port. Without publishing, the service is not reachable from outside the host; containers on the same Docker network can still reach it directly.',
    why: 'Containers have their own network; publishing is the explicit door in.',
    notToConfuse: 'EXPOSE in a Dockerfile only documents a port. It publishes nothing.',
    unit: 'networking-basics',
    sources: ['docker-port-publishing'],
  },
  compose: {
    term: 'Docker Compose',
    short: 'A tool that starts several related containers from one YAML file.',
    explain: 'compose.yaml describes services, networks and volumes; docker compose up creates them together. Typical for local development of multi-service apps.',
    why: 'Running an API, a database and a queue by hand with long docker run commands is error-prone.',
    unit: 'compose-startup-order',
    sources: ['compose-startup-order'],
  },
  oci: {
    term: 'OCI',
    short: 'The Open Container Initiative: open standards for image format, runtimes and registries.',
    explain: 'Because Docker images follow OCI specifications, other tools (Podman, containerd, Kubernetes) can build, store and run the same images.',
    why: 'One image format for every tool, instead of lock-in to one vendor.',
    unit: 'image-anatomy',
    sources: ['oci-image-spec', 'oci-distribution-spec'],
  },
  'container-runtime': {
    term: 'Container runtime',
    short: 'The low-level software that actually creates container processes (containerd, runc).',
    explain: 'containerd manages images and container lifecycles; runc asks the Linux kernel to create the isolated process. Docker Engine and Kubernetes both sit on top of them.',
    why: 'A shared, standard layer that higher-level tools can build on.',
    unit: 'docker-run-trace',
    sources: ['docker-containerd-store'],
  },
  'base-image': {
    term: 'Base image',
    short: 'The image named in FROM that your image is built on top of.',
    explain: 'For example python:3.12-slim provides Debian plus Python. Its choice decides image size, available tools, and which security fixes you inherit.',
    why: 'Nobody builds an operating system from scratch for each app.',
    unit: 'base-image-choice',
    sources: ['dockerfile-reference'],
  },
  signal: {
    term: 'Signal',
    short: 'A short notification the operating system delivers to a process, like "please stop" (SIGTERM) or "die now" (SIGKILL).',
    explain:
      'A process can install a handler to react to most signals, for example to finish work before exiting. SIGKILL cannot be handled: the kernel ends the process immediately.',
    why: 'Lets other programs, like docker stop, ask an app to shut down cleanly before forcing it.',
    unit: 'pid1-and-signals',
    sources: ['docker-cli-stop', 'man-pid-namespaces'],
  },
  'pid-1': {
    term: 'PID 1',
    short: 'The first process in a container: the one its command starts.',
    explain:
      'Inside its own PID namespace, the main process gets ID 1. The kernel treats PID 1 specially: signals it has no handler for are ignored, and it must collect finished child processes.',
    why: 'On a normal machine PID 1 is the init system; in a container your app inherits that role, often without being built for it.',
    unit: 'pid1-and-signals',
    sources: ['man-pid-namespaces'],
  },
  'exit-code': {
    term: 'Exit code',
    short: 'The number a process returns when it ends: 0 means success.',
    explain:
      'Codes above 128 usually mean "killed by a signal": 128 + the signal number. So 137 = 128 + 9 (SIGKILL) and 143 = 128 + 15 (SIGTERM). Docker itself uses 125 to 127 for its own failures.',
    why: 'The first clue when a container stops: who ended it, and how.',
    unit: 'exit-codes-restarts',
    sources: ['docker-containers-run'],
  },
  'init-process': {
    term: 'Init process',
    short: 'A tiny program that runs as PID 1 and starts your app as its child (docker run --init).',
    explain:
      'Docker\'s --init adds docker-init (based on tini). It forwards signals to its direct child and cleans up finished processes, so your app no longer has to behave like PID 1.',
    why: 'Most apps were never written to be PID 1.',
    unit: 'pid1-and-signals',
    sources: ['docker-cli-run'],
  },
  namespace: {
    term: 'Namespace',
    short: 'A Linux kernel feature that gives a group of processes their own private view of one kind of resource.',
    explain:
      'There is one type per resource: PID (which processes you can see), network (interfaces, IPs, ports), mount (files), UTS (hostname), IPC, user (user IDs), cgroup and time. A process inside a PID namespace sees only the processes in it, and gets its own numbering starting at 1. Docker puts each container in a fresh set of namespaces.',
    why: 'Isolation without a second kernel: processes share one kernel but cannot see or touch each other\'s resources.',
    notToConfuse: 'A namespace limits what a process can see; a cgroup limits how much it can use.',
    unit: 'container-is-a-process',
    sources: ['man-namespaces', 'docker-cli-run'],
  },
  cgroup: {
    term: 'cgroup (control group)',
    short: 'A Linux kernel feature that limits and measures how much CPU, memory and other resources a group of processes uses.',
    explain:
      'Docker creates a cgroup per container; docker run -m 256m writes the limit into it. Two versions exist: cgroup v1 (one tree per resource) and cgroup v2 (one unified tree, the default on current Linux distributions).',
    why: 'Without limits, one busy container can starve every other process on the host.',
    notToConfuse: 'A cgroup limits how much a process can use; a namespace limits what it can see.',
    unit: 'memory-limits',
    sources: ['kernel-cgroup-v2', 'docker-resource-constraints'],
  },
  shim: {
    term: 'containerd-shim',
    short: 'A small helper process that sits between containerd and each running container, as its parent.',
    explain:
      'On the host, a container\'s main process appears as a child of containerd-shim-runc-v2, not of dockerd. How the shim works in detail is covered in the docker run unit.',
    why: 'Because the container is not a child of dockerd, Docker can be configured (live-restore) to keep containers running while dockerd is down.',
    unit: 'docker-run-trace',
    sources: ['lab-dind29-process', 'docker-live-restore'],
  },
  'restart-policy': {
    term: 'Restart policy',
    short: 'A rule that tells Docker whether to start a container again after it stops (docker run --restart).',
    explain:
      'no (the default) never restarts; on-failure restarts after a non-zero exit code, optionally at most N times; always restarts after any exit; unless-stopped is like always but respects a manual stop across daemon restarts. Docker waits longer before each repeated restart.',
    why: 'Recovers from crashes and host reboots without a person starting the container by hand.',
    notToConfuse: 'A restart policy reacts to the container exiting, not to a failing health check.',
    unit: 'exit-codes-restarts',
    sources: ['docker-restart-policies', 'lab-dind29-restarts'],
  },
  healthcheck: {
    term: 'Health check',
    short: 'A command Docker runs inside a container at intervals to decide if it is healthy (HEALTHCHECK, --health-cmd).',
    explain:
      'Exit 0 means healthy, 1 unhealthy. After a number of failures in a row the container is marked unhealthy in docker ps and docker inspect. Docker Engine by itself only reports the status; it does not restart the container.',
    why: 'A process can be running yet useless (deadlocked, lost its database). A check tests what users actually need.',
    unit: 'exit-codes-restarts',
    sources: ['dockerfile-reference', 'lab-dind29-restarts'],
  },
  'logging-driver': {
    term: 'Logging driver',
    short: 'The component that stores or forwards what a container writes to stdout and stderr.',
    explain:
      'json-file (the default) writes one JSON file per container on the host and does not rotate it unless told to. local rotates and compresses by default. Others (fluentd, awslogs, gcplogs, syslog …) send the output elsewhere; docker logs still works through a local cache.',
    why: 'Separates "the app prints a line" from "where logs are kept", so the app needs no logging setup of its own.',
    unit: 'logs',
    sources: ['docker-logging-configure', 'docker-logging-json-file', 'docker-logging-local', 'docker-logging-dual'],
  },
} satisfies Record<string, GlossaryEntry>

export type TermId = keyof typeof glossary
