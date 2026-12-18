// Restart policies over time. Rules from the Docker docs (start-containers-automatically) and the recorded backoff:
// the delay before each restart starts at 100 ms and doubles (recorded up to 12.8 s on Docker 29.10.2); a run that
// lasted at least 10 s resets it (docker run reference). The 1-minute cap is from the same reference (not reached in
// the recordings).
export type Policy = 'no' | 'on-failure' | 'on-failure:3' | 'always' | 'unless-stopped'
export interface App { exitCode: number; runs: number } // each run exits with exitCode after `runs` seconds

export interface Event { t: number; kind: 'start' | 'die' | 'stopped'; delay?: number }
export interface Outcome { events: Event[]; restartCount: number; status: string }

const MAX_DELAY = 60

export function simulate(policy: Policy, app: App, horizon = 60, stopAt?: number): Outcome {
  const events: Event[] = []
  let t = 0, delay = 0.1, restarts = 0
  for (;;) {
    events.push({ t, kind: 'start' })
    const end = t + app.runs
    if (stopAt !== undefined && stopAt < end) {
      events.push({ t: stopAt, kind: 'stopped' })
      return { events, restartCount: restarts, status: 'Exited (by docker stop)' }
    }
    if (end > horizon) return { events, restartCount: restarts, status: `Up ${Math.round(horizon - t)} s` }
    events.push({ t: end, kind: 'die' })
    if (!wantsRestart(policy, app.exitCode, restarts)) return { events, restartCount: restarts, status: `Exited (${app.exitCode})` }
    if (app.runs >= 10) delay = 0.1 // a run of 10 s or more counts as a successful start
    restarts++
    const next = end + delay
    if (stopAt !== undefined && stopAt < next) {
      events.push({ t: stopAt, kind: 'stopped' })
      return { events, restartCount: restarts, status: `Exited (${app.exitCode})` }
    }
    if (next > horizon) return { events, restartCount: restarts, status: `Restarting (${app.exitCode})` }
    t = next
    events[events.length - 1].delay = delay
    delay = Math.min(delay * 2, MAX_DELAY)
  }
}

function wantsRestart(policy: Policy, exitCode: number, restarts: number) {
  switch (policy) {
    case 'no': return false
    case 'on-failure': return exitCode !== 0
    case 'on-failure:3': return exitCode !== 0 && restarts < 3
    case 'always': case 'unless-stopped': return true
  }
}

// The lab's worker behaviours.
export type Behaviour = 'crash' | 'done' | 'late'
export const APPS: Record<Behaviour, { label: string; app: App }> = {
  crash: { label: 'Crashes on import 4711 (exit 1 after 0.2 s)', app: { exitCode: 1, runs: 0.2 } },
  done: { label: 'Finishes the night\'s imports (exit 0)', app: { exitCode: 0, runs: 0.2 } },
  late: { label: 'Works 15 s, then crashes (exit 1)', app: { exitCode: 1, runs: 15 } },
}
