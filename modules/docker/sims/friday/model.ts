// The Friday deploy: three symptoms after one release. Every clue is an existing recording; the incident clock is
// simulated (minutes per action are illustrative, only there to make clue choice matter).
export type SymptomId = 'api' | 'worker' | 'hotfix'

export interface Clue { id: string; label: string; minutes: number; file: string; useful: boolean }
export interface Cause { id: string; label: string; correct: boolean; why: string }
export interface Symptom { id: SymptomId; title: string; report: string; clues: Clue[]; causes: Cause[]; fix: string; unit: string }

export const SYMPTOMS: Symptom[] = [
  {
    id: 'api',
    title: 'API unreachable',
    report: 'Customers get "Connection reset by peer" on port 8001. The container is Up.',
    clues: [
      { id: 'port', label: 'docker port / how it was started', minutes: 2, file: 'ports/03-listens-on-loopback', useful: true },
      { id: 'logs', label: 'docker logs | grep Running', minutes: 2, file: 'ports/03-listens-on-loopback', useful: true },
      { id: 'refused', label: 'Compare: a container with no -p', minutes: 5, file: 'ports/01-not-published', useful: false },
    ],
    causes: [
      { id: 'bind', label: 'The app now listens on 127.0.0.1 inside the container', correct: true, why: 'The log says Running on http://127.0.0.1:8000; Docker forwards to the container\'s own address, where nothing listens, so the connection is reset. From inside it works.' },
      { id: 'nopublish', label: 'The port is not published', why: 'Then the host refuses the connection (Connection refused), it does not reset it; and the run command has -p 8001:8000.', correct: false },
      { id: 'firewall', label: 'A firewall rule drops the traffic', why: 'A drop shows as a timeout, not an immediate reset.', correct: false },
    ],
    fix: 'Bind to 0.0.0.0 in the app (the release switched to app.run(port=8000), whose default host is 127.0.0.1).',
    unit: 'networking-basics',
  },
  {
    id: 'worker',
    title: 'Worker keeps dying',
    report: 'The CSV import worker shows Exited (137). The last log line is "loaded 50 MB of the CSV".',
    clues: [
      { id: 'inspect', label: 'docker inspect: ExitCode, OOMKilled', minutes: 2, file: 'memory/01-pid1-oom', useful: true },
      { id: 'codes', label: 'Compare: what other exit codes look like', minutes: 3, file: 'restarts/01-exit-codes', useful: true },
    ],
    causes: [
      { id: 'oom', label: 'The kernel killed it at the 64 MiB memory limit', correct: true, why: 'OOMKilled=true. Exit 137 alone only means SIGKILL: the recorded x137 container also exited 137 with oom=false.' },
      { id: 'bug', label: 'A bug in the import code made it exit', why: 'A Python error exits 1 with a traceback, not 137 without one.', correct: false },
      { id: 'stop', label: 'Someone ran docker stop', why: 'Possible for 137 in general (after the stop timeout), but OOMKilled=true settles it.', correct: false },
    ],
    fix: 'Raise the limit to what the import needs, or stream the CSV instead of loading it whole.',
    unit: 'memory-limits',
  },
  {
    id: 'hotfix',
    title: 'Every hotfix build reinstalls everything',
    report: 'Each one-line fix rebuilds the image from pip install onwards.',
    clues: [
      { id: 'naive', label: 'Build log after a one-line app edit (release Dockerfile)', minutes: 3, file: 'build-cache/02-naive-after-app-edit', useful: true },
      { id: 'ordered', label: 'Build log after the same edit (previous Dockerfile)', minutes: 3, file: 'build-cache/04-ordered-after-app-edit', useful: true },
    ],
    causes: [
      { id: 'order', label: 'COPY . . now comes before pip install, so any file change invalidates the install step', correct: true, why: 'The naive log runs pip install again (DONE 3.3s); the ordered log shows it CACHED.' },
      { id: 'registry', label: 'The registry is slow', why: 'The log shows a local build step rerunning, not a pull.', correct: false },
      { id: 'size', label: 'The image got bigger', why: 'Recorded: naive, ordered and cleanup images are all 207MB. Size did not change; the cache did.', correct: false },
    ],
    fix: 'Restore COPY requirements.txt + pip install before COPY . . (and add a .dockerignore).',
    unit: 'build-cache',
  },
]

export interface Progress { opened: Record<SymptomId, string[]>; answered: Partial<Record<SymptomId, string>> }

export const empty = (): Progress => ({ opened: { api: [], worker: [], hotfix: [] }, answered: {} })

export function minutes(p: Progress): number {
  let m = 0
  for (const s of SYMPTOMS) {
    for (const c of s.clues) if (p.opened[s.id].includes(c.id)) m += c.minutes
    if (p.answered[s.id]) m += 5 // applying a fix and redeploying
  }
  return m
}

export const solved = (p: Progress, id: SymptomId) => SYMPTOMS.find((s) => s.id === id)!.causes.find((c) => c.id === p.answered[id])?.correct === true
export const allSolved = (p: Progress) => SYMPTOMS.every((s) => solved(p, s.id))
