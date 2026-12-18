import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { averageCpus, spread } from './model'

const rec = (n: string) => readFileSync(new URL(`../../recorded/cpu/${n}.txt`, import.meta.url), 'utf8')
const walls = (t: string) => {
  const m = /p50=(\d+) p95=(\d+) max=(\d+)/.exec(t)!
  return { p50: Number(m[1]), max: Number(m[3]) }
}
const B = { workers: 2, cpuMs: 60 } // the recorded burst

describe('throttling model matches recorded bursts (Docker 29.10.2, cgroup v1)', () => {
  const cases: [string, number | null][] = [['02-burst-nolimit', null], ['03-burst-cpus1', 1], ['04-burst-cpus05', 0.5]]
  for (const [name, cpus] of cases) {
    it(name, () => {
      const r = walls(rec(name)), m = spread(cpus, B)
      // the recorded p50 lies within the model's range over start phases, and the worst case agrees within 15 ms
      expect(r.p50).toBeGreaterThanOrEqual(m.min - 5)
      expect(r.p50).toBeLessThanOrEqual(m.max + 5)
      expect(Math.abs(r.max - m.max)).toBeLessThanOrEqual(15)
    })
  }
  it('throttling shows in cpu.stat only when limited', () => {
    expect(rec('02-burst-nolimit')).toContain('nr_throttled 0')
    expect(Number(/nr_throttled (\d+)/.exec(rec('04-burst-cpus05'))![1])).toBeGreaterThan(0)
  })
  it('the average looks idle', () => {
    expect(averageCpus(B, 1000)).toBeCloseTo(0.12)
  })
})
