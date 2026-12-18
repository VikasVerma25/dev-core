import type { TermId } from '../../glossary'

// Illustrative diagrams for unit A0. Nodes appear when first used and glow while a frame talks about them.
export interface Node { id: string; x: number; y: number; w: number; h: number; label: string; sub?: string; term?: TermId; kind?: 'box' | 'stack' | 'store' | 'machine' }
export interface Edge { id: string; d: string; label?: string; lx?: number; ly?: number }
export interface Frame { caption: string; on: string[] }
export interface Scene { nodes: Node[]; edges: Edge[]; frames: Frame[] }

export const lifecycle: Scene = {
  nodes: [
    { id: 'dockerfile', x: 20, y: 40, w: 130, h: 70, label: 'Dockerfile', sub: 'the recipe', term: 'dockerfile' },
    { id: 'image', x: 230, y: 30, w: 140, h: 90, label: 'Image', sub: 'read-only layers', term: 'image', kind: 'stack' },
    { id: 'c1', x: 450, y: 10, w: 150, h: 60, label: 'Container 1', sub: 'tally-api', term: 'container' },
    { id: 'c2', x: 450, y: 90, w: 150, h: 60, label: 'Container 2', sub: 'same image', term: 'container' },
    { id: 'registry', x: 230, y: 200, w: 140, h: 64, label: 'Registry', sub: 'Hub or private', term: 'registry', kind: 'store' },
    { id: 'server', x: 450, y: 200, w: 175, h: 64, label: 'Another machine', sub: 'pulls & runs', kind: 'machine' },
    { id: 'volume', x: 640, y: 10, w: 110, h: 60, label: 'Volume', sub: 'data survives', term: 'volume', kind: 'store' },
    { id: 'port', x: 640, y: 90, w: 110, h: 60, label: 'Port 8000', sub: 'published', term: 'port-publishing' },
  ],
  edges: [
    { id: 'build', d: 'M150 75 L230 75', label: 'build', lx: 172, ly: 66 },
    { id: 'run1', d: 'M370 60 L450 40', label: 'run', lx: 396, ly: 40 },
    { id: 'run2', d: 'M370 90 L450 120', label: 'run', lx: 396, ly: 122 },
    { id: 'push', d: 'M300 120 L300 200', label: 'push', lx: 308, ly: 165 },
    { id: 'pull', d: 'M370 232 L450 232', label: 'pull', lx: 396, ly: 224 },
    { id: 'mount', d: 'M600 40 L640 40' },
    { id: 'publish', d: 'M600 120 L640 120' },
  ],
  frames: [
    { caption: 'A Dockerfile lists the steps to build Tally: start from Python, copy the code, install dependencies, set the start command.', on: ['dockerfile'] },
    { caption: 'docker build follows the recipe and produces an image: a read-only stack of layers with everything Tally needs to run.', on: ['dockerfile', 'build', 'image'] },
    { caption: 'docker run starts a container from the image. The container is your app running as an isolated process.', on: ['image', 'run1', 'c1'] },
    { caption: 'Run the image again and you get a second, independent container. Each has its own writable layer; files one writes are invisible to the other.', on: ['image', 'run2', 'c2'] },
    { caption: 'Data that must outlive a container goes in a volume. A published port lets traffic from outside the host reach the app.', on: ['c1', 'mount', 'volume', 'publish', 'port'] },
    { caption: 'docker push uploads the image to a registry so other machines can get it.', on: ['image', 'push', 'registry'] },
    { caption: 'Another machine pulls the same image and runs it. Same bytes, so the same user space everywhere: that is the point. The kernel, CPU and configuration still come from the machine it runs on.', on: ['registry', 'pull', 'server'] },
  ],
}

export const pipeline: Scene = {
  nodes: [
    { id: 'dev', x: 10, y: 90, w: 130, h: 64, label: 'Laptop', sub: 'code, Dockerfile', kind: 'machine' },
    { id: 'git', x: 160, y: 90, w: 100, h: 64, label: 'Git', sub: 'push' },
    { id: 'ci', x: 290, y: 90, w: 120, h: 64, label: 'CI', sub: 'docker build', term: 'build-cache' },
    { id: 'registry', x: 440, y: 90, w: 130, h: 64, label: 'Registry', sub: 'tag + digest', term: 'registry', kind: 'store' },
    { id: 'servers', x: 600, y: 30, w: 150, h: 64, label: 'Servers', sub: 'docker run', kind: 'machine' },
    { id: 'k8s', x: 600, y: 150, w: 150, h: 64, label: 'Kubernetes', sub: 'runs many', kind: 'machine' },
    { id: 'f-cache', x: 290, y: 200, w: 120, h: 50, label: '⚡ Slow CI', sub: 'empty cache' },
    { id: 'f-tag', x: 440, y: 200, w: 130, h: 50, label: '⚡ Tag moved', sub: 'latest ≠ tested', term: 'digest' },
    { id: 'f-pull', x: 600, y: 245, w: 150, h: 50, label: '⚡ Pull fails', sub: 'limits · CPU arch' },
  ],
  edges: [
    { id: 'e1', d: 'M140 122 L160 122' },
    { id: 'e2', d: 'M260 122 L290 122' },
    { id: 'e3', d: 'M410 122 L440 122', label: 'push', lx: 410, ly: 112 },
    { id: 'e4', d: 'M570 110 L600 62', label: 'pull', lx: 574, ly: 78 },
    { id: 'e5', d: 'M570 134 L600 182' },
    { id: 'x1', d: 'M350 154 L350 200' },
    { id: 'x2', d: 'M505 154 L505 200' },
    { id: 'x3', d: 'M675 214 L675 245' },
  ],
  frames: [
    { caption: 'A developer changes code and pushes it to Git. Nothing runs on their laptop in production.', on: ['dev', 'e1', 'git'] },
    { caption: 'CI builds the image. CI machines are often brand new for every job, so the build cache is empty unless you persist it.', on: ['git', 'e2', 'ci', 'x1', 'f-cache'] },
    { caption: 'CI pushes the image with a tag (readable name) and gets a digest (exact content ID). Tags can be moved later; digests cannot.', on: ['ci', 'e3', 'registry', 'x2', 'f-tag'] },
    { caption: 'Servers or Kubernetes pull the image and run it. Pulls can fail: Docker Hub limits unauthenticated pulls (100 per 6 hours as of 2026-12), and an image built for the wrong CPU architecture fails with "exec format error".', on: ['registry', 'e4', 'servers', 'e5', 'k8s', 'x3', 'f-pull'] },
  ],
}

export const internals: Scene = {
  nodes: [
    { id: 'kernel', x: 20, y: 250, w: 730, h: 50, label: 'One Linux kernel', sub: 'shared by every container on the host' },
    { id: 'proc', x: 60, y: 30, w: 200, h: 70, label: 'python app.py', sub: 'a normal process', term: 'container' },
    { id: 'ns', x: 40, y: 130, w: 230, h: 90, label: 'Namespaces', sub: 'own PIDs, network, files' },
    { id: 'cg', x: 290, y: 130, w: 210, h: 90, label: 'cgroups', sub: 'CPU & memory limits' },
    { id: 'fs', x: 520, y: 30, w: 230, h: 190, label: 'Filesystem', sub: 'image layers + writable layer', term: 'layer', kind: 'stack' },
    { id: 'vm', x: 290, y: 30, w: 200, h: 70, label: 'No guest kernel', sub: 'unlike a virtual machine' },
  ],
  edges: [
    { id: 'p-ns', d: 'M160 100 L160 130' },
    { id: 'p-cg', d: 'M260 70 L390 130' },
    { id: 'p-fs', d: 'M260 50 L520 50' },
    { id: 'down', d: 'M390 220 L390 250' },
  ],
  frames: [
    { caption: 'Inside the "container" is your app: an ordinary process running on the host\'s kernel.', on: ['proc', 'kernel'] },
    { caption: 'Namespaces give that process its own view: it sees only its own processes (it is PID 1), its own network interfaces, its own files and hostname.', on: ['proc', 'p-ns', 'ns'] },
    { caption: 'cgroups cap how much CPU and memory it may use. At the memory limit the kernel first tries to reclaim memory, then kills a process in the container.', on: ['proc', 'p-cg', 'cg'] },
    { caption: 'Its filesystem is the image\'s read-only layers stacked with a thin writable layer on top, merged into one view (overlayfs).', on: ['proc', 'p-fs', 'fs'] },
    { caption: 'There is no second kernel: the image brings files, not a kernel. That is why containers start fast and are light, and also why they are a weaker boundary than a VM.', on: ['vm', 'kernel', 'down'] },
  ],
}
