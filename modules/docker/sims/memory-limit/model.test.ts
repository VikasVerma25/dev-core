import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { PROCESS_MIB, run } from './model'

const rec = (n: string) => readFileSync(new URL(`../../recorded/memory/${n}.txt`, import.meta.url), 'utf8')
const lastLoaded = (t: string) => Math.max(...[...t.matchAll(/loaded (\d+) MB/g)].map((m) => Number(m[1])))

describe('memory model matches recorded runs (Docker 29.10.2, cgroup v1)', () => {
  it('PID 1 runs out: exit 137, OOMKilled, no error logged', () => {
    const r = rec('01-pid1-oom'), out = run({ limit: 64, csv: 200, mode: 'pid1' })
    expect(out.loaded).toBe(lastLoaded(r))
    expect(r).toContain(`exit=${out.exitCode} OOMKilled=${out.oomKilled}`)
    expect(r).not.toMatch(/MemoryError|import done/)
  })
  it('a child runs out: the container keeps running, OOMKilled is still true', () => {
    const r = rec('02-child-oom'), out = run({ limit: 64, csv: 200, mode: 'child' })
    expect(out.loaded).toBe(lastLoaded(r))
    expect(r).toContain('return code -9')
    expect(r).toContain(`Running=${out.containerRunning} exit=0 OOMKilled=${out.oomKilled}`)
  })
  it('per-process overhead matches docker stats for a process holding 30 MiB', () => {
    const used = Number(/m4 +([\d.]+)MiB/.exec(rec('05-stats'))![1])
    expect(Math.abs(used - (PROCESS_MIB + 30))).toBeLessThan(0.5)
  })
  it('no limit: the import finishes', () => {
    expect(run({ limit: null, csv: 200, mode: 'pid1' })).toMatchObject({ killed: false, exitCode: 0, loaded: 200 })
  })
})
