// What happens on `docker stop`, by who is PID 1. Rules (sources: man-pid-namespaces, docker-cli-stop, debian-dash-patches;
// every combination below was recorded on Docker 29.10.2, see recorded/pid1):
// - docker stop sends SIGTERM to PID 1, waits the timeout, then SIGKILL.
// - The kernel does not apply a default action for signals PID 1 has no handler for, so an unhandled SIGTERM is ignored.
// - Shell form `sh -c "app"`: Debian's dash stays PID 1 (and ignores SIGTERM); busybox sh (Alpine) replaces itself with the app.
// - --init puts docker-init at PID 1; it forwards SIGTERM to its direct child only.

export type Form = 'exec' | 'shell'
export type Base = 'debian' | 'alpine'

export interface StopConfig {
  form: Form
  base: Base
  handler: boolean // app installs a SIGTERM handler that finishes work and exits 0
  init: boolean
  timeout: number // seconds, docker stop -t
}

export interface StopEvent {
  t: number // seconds after docker stop
  text: string
  tone: 'info' | 'ok' | 'bad'
}

export interface StopOutcome {
  tree: string[] // process tree, PID 1 first
  graceful: boolean // the app's own shutdown code ran
  seconds: number
  exitCode: number
  events: StopEvent[]
}

export function stop(c: StopConfig): StopOutcome {
  const shellStays = c.form === 'shell' && c.base === 'debian'
  const tree = [...(c.init ? ['docker-init'] : []), ...(shellStays ? ['sh -c "python app.py"'] : []), 'python app.py']
  const pid1 = tree[0]
  const first: StopEvent = { t: 0, text: `docker stop sends SIGTERM to PID 1: ${pid1}`, tone: 'info' }
  const kill = (why: string): StopOutcome => ({
    tree, graceful: false, seconds: c.timeout, exitCode: 137,
    events: [first, { t: 0, text: why, tone: 'bad' },
      { t: c.timeout, text: `Timeout (${c.timeout} s): SIGKILL. Everything dies mid-work.`, tone: 'bad' }],
  })

  if (c.init) {
    const child = tree[1]
    if (child.startsWith('sh')) {
      return {
        tree, graceful: false, seconds: 0, exitCode: 143,
        events: [first, { t: 0, text: 'docker-init forwards SIGTERM to its child: sh', tone: 'info' },
          { t: 0, text: 'sh is not PID 1, so SIGTERM terminates it at once. The app is killed with it; its handler never runs.', tone: 'bad' },
          { t: 0, text: 'Exit code 143 = 128 + 15 (SIGTERM). Fast, but not graceful.', tone: 'bad' }],
      }
    }
    return c.handler
      ? { tree, graceful: true, seconds: 0, exitCode: 0,
          events: [first, { t: 0, text: 'docker-init forwards SIGTERM to the app', tone: 'info' },
            { t: 0, text: 'The handler finishes work and exits 0. docker-init exits with the same code.', tone: 'ok' }] }
      : { tree, graceful: false, seconds: 0, exitCode: 143,
          events: [first, { t: 0, text: 'docker-init forwards SIGTERM to the app', tone: 'info' },
            { t: 0, text: 'The app is not PID 1, so the default action applies: it terminates. Exit 143 = 128 + 15.', tone: 'ok' }] }
  }
  if (shellStays) return kill('sh is PID 1 and has no SIGTERM handler: the signal is ignored and never reaches the app.')
  if (!c.handler) return kill('The app is PID 1 with no SIGTERM handler: the kernel ignores the signal.')
  return {
    tree, graceful: true, seconds: 0, exitCode: 0,
    events: [first, { t: 0, text: 'The app is PID 1 and handles SIGTERM: it finishes work and exits 0.', tone: 'ok' }],
  }
}
