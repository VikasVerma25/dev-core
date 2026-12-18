// Production readiness review of Tally: each item, how it is checked, and the before/after state as recorded
// (model.test.ts checks every recorded state against recordings/production).
export type Where = 'image' | 'run' | 'pipeline'
export type State = 'pass' | 'fail' | 'partial'

export interface Item {
  id: string
  label: string
  where: Where
  check: string // the command or evidence that answers it
  before: State
  after: State
  note: string
  unit?: string // the unit that teaches it in depth
}

export const ITEMS: Item[] = [
  { id: 'pin', label: 'Base pinned by digest', where: 'image', check: 'FROM line', before: 'fail', after: 'pass', note: 'Reproducible; needs a routine that bumps the digest.', unit: 'base-image-choice' },
  { id: 'user', label: 'Runs as non-root', where: 'image', check: 'docker run … id', before: 'fail', after: 'partial', note: 'USER 10001 alone leaves gid 0 (root group); use USER 10001:10001.', unit: 'container-security' },
  { id: 'health', label: 'Health check', where: 'image', check: '.Config.Healthcheck', before: 'fail', after: 'pass', note: 'Tests /health, what callers need.', unit: 'compose-startup-order' },
  { id: 'readonly', label: 'Read-only root filesystem', where: 'run', check: '.HostConfig.ReadonlyRootfs', before: 'fail', after: 'pass', note: 'Writes go to a tmpfs /tmp; anything else is refused.', unit: 'container-security' },
  { id: 'caps', label: 'Capabilities dropped', where: 'run', check: '.HostConfig.CapDrop', before: 'fail', after: 'pass', note: 'Port 8000 needs no capability.', unit: 'container-security' },
  { id: 'limits', label: 'Memory and PID limits', where: 'run', check: '.HostConfig.Memory / PidsLimit', before: 'fail', after: 'pass', note: 'A leak or fork loop stays inside the container.', unit: 'memory-limits' },
  { id: 'logs', label: 'Log rotation', where: 'run', check: '.HostConfig.LogConfig', before: 'fail', after: 'pass', note: 'json-file with max-size and max-file.', unit: 'logs' },
  { id: 'restart', label: 'Bounded restart policy', where: 'run', check: '.HostConfig.RestartPolicy', before: 'fail', after: 'pass', note: 'on-failure:5 restarts crashes, then gives up visibly.', unit: 'exit-codes-restarts' },
  { id: 'sbom', label: 'SBOM generated', where: 'pipeline', check: 'buildx build --sbom=true', before: 'fail', after: 'pass', note: 'A package list to answer "are we affected?" when a CVE lands.' },
  { id: 'scan', label: 'Vulnerability scan in CI', where: 'pipeline', check: 'a scanner over the image or SBOM', before: 'fail', after: 'fail', note: 'Not recorded here (needs an online vulnerability database).' },
]

export const score = (side: 'before' | 'after') => ITEMS.filter((i) => i[side] === 'pass').length
