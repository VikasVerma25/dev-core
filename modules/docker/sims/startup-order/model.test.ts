import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { run, WAITS, type Wait } from './model'

const rec = (n: string) => readFileSync(new URL(`../../recorded/compose-startup/${n}.txt`, import.meta.url), 'utf8')
const apiLines = (t: string) => t.split('\n').filter((l) => l.startsWith('api: '))

describe('startup order matches recordings (Compose v5.8.1, Docker 29.10.2)', () => {
  for (const w of Object.keys(WAITS) as Wait[]) {
    it(w, () => {
      const t = rec(WAITS[w].file)
      const o = run(w)
      expect(apiLines(t)).toEqual(o.apiLog)
      if (w === 'started') expect(t).toContain('(exit 1)')
      if (w === 'healthy') expect(t).toMatch(/^api exited 0$/m)
      if (w === 'retry') expect(t.trim().split('\n').at(-1)).toBe(String(o.restarts))
    })
  }
  it('service_healthy: db was healthy when api started', () => {
    expect(rec('02-service-healthy')).toContain('healthy 3 checks')
  })
})
