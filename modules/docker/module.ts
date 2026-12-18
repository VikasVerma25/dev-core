import type { ModuleMeta, UnitMeta } from '../../src/shell/types'
import { glossary } from './glossary'
import { HostMap } from './HostMap'

const P = {
  why: 'Why containers',
  process: 'A container is a process',
  images: 'Images & builds',
  lifecycle: 'Running & stopping',
  net: 'Networking',
  storage: 'Storage',
  resources: 'Resources & limits',
  security: 'Security',
  compose: 'Compose & production',
  capstone: 'Capstone',
}

const planned = (id: string, part: string, title: string, situation: string, prereqs: string[]): UnitMeta => ({
  id, part, title, situation, prereqs, status: 'planned',
})

const units: UnitMeta[] = [
  {
    id: 'orientation',
    part: P.why,
    title: 'What Docker is for',
    situation: 'Your team says "just ship the container". What does that mean?',
    prereqs: [],
    status: 'draft',
    ladder: {
      L1: 'The job Docker does; Dockerfile → image → container → registry',
      L2: 'First commands: build, run, ps, logs, exec',
      L3: 'Where Docker sits in a delivery pipeline and what breaks there',
      L4: 'Landscape: VMs, Podman, containerd, LXC, Buildpacks, Nix; OCI standards',
    },
    sources: ['docker-cli-run', 'oci-image-spec', 'man-namespaces', 'docker-hub-pull-limits', 'lab-dind29-orientation'],
    load: () => import('./units/OrientationUnit'),
  },
  planned('why-containers', P.why, 'Works on my machine', "Tally runs on one laptop and fails on another", ['orientation']),
  {
    id: 'container-is-a-process',
    part: P.process,
    title: 'A container is just a process',
    situation: '`ps` on the host shows your "container" as an ordinary process',
    prereqs: ['orientation'],
    status: 'draft',
    ladder: {
      L1: 'One process, two views: host PID vs PID 1; one shared kernel; Docker Desktop\'s VM',
      L2: 'The seven namespace types; sharing one with --pid/--network/--uts=host; acting on a container from the host',
      L3: 'cgroups vs namespaces; host monitoring; debugging slim images with --pid=container:',
      L4: 'Namespace IDs; what is not isolated (user namespace, cgroup namespace on v1, the kernel); interview',
    },
    sources: ['man-namespaces', 'docker-cli-run', 'docker-cli-dockerd', 'docker-network-host', 'kernel-cgroup-v2', 'docker-security', 'docker-desktop-windows-install', 'lab-dind29-process'],
    load: () => import('./units/ProcessUnit'),
  },
  planned('docker-run-trace', P.process, 'What happens on docker run', 'What happens between Enter and the first log line?', ['container-is-a-process']),
  {
    id: 'build-cache',
    part: P.images,
    title: 'Why does every build reinstall everything?',
    situation: 'A one-line change reinstalls every dependency',
    prereqs: ['orientation'],
    status: 'draft',
    ladder: {
      L1: 'Layers and the build cache; the cascade after the first miss',
      L2: 'Order a Dockerfile for cache hits; .dockerignore; stale apt-get update',
      L3: 'CI runners with empty caches; persisting the cache',
      L4: 'Cache keys, whiteouts, multi-stage builds; interview questions',
    },
    sources: ['docker-build-cache-invalidation', 'docker-build-best-practices', 'docker-cache-backends', 'lab-dind29-build-cache'],
    load: () => import('./units/BuildCacheUnit'),
  },
  planned('image-anatomy', P.images, 'What is inside an image', 'Production runs a different tally:latest than staging', ['build-cache']),
  planned('build-secrets', P.images, 'Secrets in images', 'A database password is found in a public image', ['build-cache']),
  planned('multi-arch', P.images, 'exec format error', 'Built on an ARM laptop, the deploy fails', ['image-anatomy']),
  {
    id: 'pid1-and-signals',
    part: P.lifecycle,
    title: 'The 10-second shutdown',
    situation: 'Every deploy hangs 10 s and in-flight work is lost',
    prereqs: ['orientation'],
    status: 'draft',
    ladder: {
      L1: 'What docker stop does: SIGTERM, wait, SIGKILL; reading exit codes 0/137/143',
      L2: 'Exec form, handling SIGTERM, --init; making Tally stop gracefully',
      L3: 'Stop timeouts vs long jobs, rolling deploys, STOPSIGNAL',
      L4: 'PID 1 signal semantics, dash vs busybox exec, init forwarding, zombies; interview',
    },
    sources: ['docker-cli-stop', 'man-pid-namespaces', 'debian-dash-patches', 'dockerfile-reference', 'docker-cli-run', 'lab-dind29-pid1'],
    load: () => import('./units/Pid1Unit'),
  },
  planned('exit-codes-restarts', P.lifecycle, 'Restart loops', 'The worker restarts in a loop at night', ['pid1-and-signals']),
  planned('logs', P.lifecycle, 'Disk full', 'The disk is 100% full and nothing changed', ['exit-codes-restarts']),
  planned('networking-basics', P.net, "Can't reach my app", 'The API runs but curl from the host fails', ['container-is-a-process']),
  planned('service-discovery', P.net, 'Finding other containers', 'The API cannot reach postgres by name', ['networking-basics']),
  planned('published-ports-firewall', P.net, 'Exposed by accident', 'The database is reachable from the internet', ['networking-basics']),
  planned('data-persistence', P.storage, 'Where did my data go?', 'After docker rm, all test data is gone', ['build-cache']),
  planned('permissions', P.storage, 'Permission denied', 'The worker cannot write to a bind-mounted folder', ['data-persistence']),
  planned('crlf-entrypoint', P.storage, 'The file that does not exist', 'entrypoint.sh: no such file or directory', ['data-persistence']),
  planned('memory-limits', P.resources, 'Killed without a word', 'Exit 137 while importing a big CSV, no error logged', ['container-is-a-process']),
  planned('cpu-limits', P.resources, 'Slow at low CPU', 'p99 latency spikes while CPU looks idle', ['memory-limits']),
  planned('container-security', P.security, 'How isolated is it?', 'Mounting docker.sock "just for monitoring"', ['container-is-a-process']),
  planned('base-image-choice', P.security, 'Choosing a base image', 'ubuntu, slim, alpine, distroless or scratch?', ['build-cache']),
  planned('compose-startup-order', P.compose, 'Not ready yet', 'The API crashes because Postgres is not ready', ['service-discovery']),
  planned('production-hygiene', P.compose, 'Production readiness', 'Review an image before it goes to customers', ['base-image-choice']),
  planned('friday-deploy', P.capstone, 'The Friday deploy', 'Several things fail at once after a release', ['memory-limits', 'networking-basics', 'build-cache']),
]

export const docker: ModuleMeta = {
  id: 'docker',
  title: 'Docker',
  track: 'Infrastructure',
  tagline: 'From "what is a container" to debugging them in production.',
  parts: Object.values(P),
  units,
  glossary,
  Map: HostMap,
}
