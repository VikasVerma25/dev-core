// Tally's CSV import under a memory limit. The import holds rows in memory, 10 MiB at a time.
// Measured on Docker 29.10.2 (cgroup v1): a python:3.12-slim process holding 30 MiB shows 34.3 MiB in docker stats, so
// one Python process costs about 4.3 MiB before the data. At the limit the kernel tries to reclaim memory; anonymous
// memory (the rows) cannot be reclaimed without swap, so it OOM-kills a process in the container.
// Simplifications: no swap, fixed per-process overhead, allocation in whole 10 MiB chunks.
export const CHUNK = 10
export const PROCESS_MIB = 4.3

export type Mode = 'pid1' | 'child' // where the import runs: in the main process, or a child it starts
export interface Run { limit: number | null; csv: number; mode: Mode } // MiB; null = no limit

export interface Outcome {
  steps: number[] // container memory (MiB) after each chunk that succeeded
  loaded: number // MiB reported loaded before the end
  killed: boolean
  containerRunning: boolean
  exitCode: number | null // container exit code; null while it keeps running
  oomKilled: boolean // docker inspect .State.OOMKilled
  log: string[]
}

export function run({ limit, csv, mode }: Run): Outcome {
  const base = PROCESS_MIB * (mode === 'child' ? 2 : 1)
  const chunks = Math.ceil(csv / CHUNK)
  const steps: number[] = []
  const log: string[] = []
  let killed = false
  for (let i = 1; i <= chunks; i++) {
    const used = base + i * CHUNK
    if (limit !== null && used > limit) { killed = true; break }
    steps.push(used)
    log.push(`loaded ${i * CHUNK} MB of the CSV`)
  }
  if (!killed) log.push('import done')
  if (mode === 'child') log.push(`import worker ended with return code ${killed ? -9 : 0}`)
  return {
    steps,
    loaded: steps.length * CHUNK,
    killed,
    containerRunning: mode === 'child',
    exitCode: mode === 'child' ? null : killed ? 137 : 0,
    oomKilled: killed,
    log,
  }
}
