import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { BYTES_PER_LINE, growth, keptLines } from './model'

const rec = (n: string) => readFileSync(new URL(`../../recorded/logs/${n}.txt`, import.meta.url), 'utf8')

describe('log growth model matches recorded runs (Docker 29.10.2)', () => {
  it('per-line sizes come from the recordings', () => {
    const json = Number(/^(\d+) KiB/m.exec(rec('02-json-file'))![1]) * 1024
    const local = Number(/^(\d+) container\.log/m.exec(rec('03-rotation'))![1])
    expect(BYTES_PER_LINE.json * 50000).toBeCloseTo(json, 0)
    expect(BYTES_PER_LINE.local * 50000).toBeCloseTo(local, 0)
  })
  it('max-size=1m, max-file=3 keeps what the model predicts', () => {
    const r = rec('03-rotation')
    const files = [...r.matchAll(/^(\d+) \w+-json\.log(\.\d)?$/gm)].map((m) => Number(m[1]))
    expect(files).toHaveLength(3)
    files.filter((_, i) => i > 0).forEach((f) => expect(Math.abs(f - 1e6)).toBeLessThan(200)) // 1m = 1,000,000 bytes
    const kept = Number(/docker logs l2 \| wc -l\n(\d+)/.exec(r)![1])
    const [lo, hi] = keptLines(1e6, 3, BYTES_PER_LINE.json)
    expect(kept).toBeGreaterThanOrEqual(lo)
    expect(kept).toBeLessThanOrEqual(hi)
  })
  it('defaults never stop growing; local stops at 100 MB', () => {
    expect(growth('json-default', 50, 20e9).daysUntilFull).toBeGreaterThan(0)
    expect(growth('local-default', 50, 20e9).daysUntilFull).toBeNull()
    expect(growth('local-default', 50, 20e9).usedAfter(365)).toBe(100e6)
  })
})
