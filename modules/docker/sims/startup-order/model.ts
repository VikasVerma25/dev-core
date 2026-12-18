// What happens to an API that connects to Postgres once at startup, under three compose setups.
// Outcomes are the recorded ones (model.test.ts checks them against recordings/compose-startup).
export type Wait = 'started' | 'healthy' | 'retry'

export interface Outcome {
  apiLog: string[] // api output, in order
  apiExit: number
  restarts: number
  why: string
}

export const WAITS: Record<Wait, { label: string; yaml: string; file: string }> = {
  started: { label: 'depends_on: [db]', yaml: 'depends_on: [db]', file: '01-depends-on' },
  healthy: { label: 'condition: service_healthy', yaml: 'depends_on:\n  db:\n    condition: service_healthy', file: '02-service-healthy' },
  retry: { label: 'depends_on + restart: on-failure', yaml: 'depends_on: [db]\nrestart: on-failure', file: '03-restart' },
}

const OK = 'api: connected to db'
const FAIL = 'api: cannot reach db:5432'

// failedTries: how many api starts happen before Postgres accepts connections (recorded: 3 with restart: on-failure).
export function run(wait: Wait, failedTries = 3): Outcome {
  if (wait === 'healthy')
    return { apiLog: [OK], apiExit: 0, restarts: 0, why: 'Compose started api only after pg_isready passed, so the first and only connect works.' }
  if (wait === 'started')
    return { apiLog: [FAIL], apiExit: 1, restarts: 0, why: 'Compose started api as soon as the db container was running; Postgres was still initialising.' }
  return {
    apiLog: [...Array(failedTries).fill(FAIL), OK],
    apiExit: 0,
    restarts: failedTries,
    why: 'Each failed start exits 1, Docker restarts it, and eventually Postgres is ready. Works, but the logs look like a crash loop.',
  }
}
