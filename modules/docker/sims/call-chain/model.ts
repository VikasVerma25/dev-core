// docker run as a chain of components. A request travels down the chain until one of them refuses it; the error text
// and exit code tell you which one. Checked against recordings on Docker 29.10.2 (model.test.ts).
export type Stage = 'cli' | 'daemon' | 'registry' | 'runtime' | 'app'

export const CHAIN: { id: Stage; name: string; job: string }[] = [
  { id: 'cli', name: 'docker CLI', job: 'Parses your flags and sends one API request to dockerd' },
  { id: 'daemon', name: 'dockerd', job: 'Checks the request, finds or pulls the image, prepares storage and network' },
  { id: 'registry', name: 'Registry', job: 'Supplies the image if it is not on this host yet (only then)' },
  { id: 'runtime', name: 'containerd → shim → runc', job: 'Turns the container into an OCI bundle; runc creates namespaces and cgroups and starts the process' },
  { id: 'app', name: 'Your app', job: 'Runs as PID 1; its exit code becomes the container\'s' },
]

export interface Scenario {
  id: string
  label: string
  recording: string
  stage: Stage // where it stops; 'app' means it reached the app
  exitCode: number
  pulls?: boolean
}

export const SCENARIOS: Scenario[] = [
  { id: 'cli', label: 'Typo in a flag (--memroy)', recording: '05-err-cli', stage: 'cli', exitCode: 125 },
  { id: 'image', label: 'Image that does not exist', recording: '06-err-image', stage: 'registry', exitCode: 125, pulls: true },
  { id: 'daemon', label: 'Impossible limit (-m 1k)', recording: '07-err-daemon', stage: 'daemon', exitCode: 125 },
  { id: 'notfound', label: 'Command not in the image', recording: '08-err-notfound', stage: 'runtime', exitCode: 127 },
  { id: 'notexec', label: 'Command is not executable', recording: '09-err-notexec', stage: 'runtime', exitCode: 126 },
  { id: 'app', label: 'App starts, then fails', recording: '10-app-exit', stage: 'app', exitCode: 3 },
]

// The stages a request passes through, in order, up to where it stops.
export const hops = (s: Scenario): Stage[] => {
  const path: Stage[] = ['cli', 'daemon', ...(s.pulls ? ['registry' as const] : []), 'runtime', 'app']
  return path.slice(0, path.indexOf(s.stage) + 1)
}

// Read an error the way an engineer does: the phrases each layer puts in its messages.
export const classify = (output: string): Stage => {
  if (/OCI runtime|runc create failed/.test(output)) return 'runtime'
  if (/pull access denied|manifest unknown|toomanyrequests/i.test(output)) return 'registry'
  if (/Error response from daemon/.test(output)) return 'daemon'
  // the CLI refused the flags, or never reached dockerd at all
  if (/unknown flag|invalid argument|Usage:|failed to connect to the docker API|Cannot connect to the Docker daemon/.test(output)) return 'cli'
  return 'app'
}
