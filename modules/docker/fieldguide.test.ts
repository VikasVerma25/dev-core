import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { GUIDE } from './fieldguide'
import { docker } from './module'

const rec = (f: string) => readFileSync(new URL(`./recorded/${f}.txt`, import.meta.url), 'utf8').replace(/\s+/g, ' ')

describe('field guide', () => {
  it('every error text is in its recording, with the recorded exit code', () => {
    for (const e of GUIDE) {
      const t = rec(e.file)
      expect(t, e.says).toContain(e.says)
      if (e.exit !== undefined) expect(t, `${e.says} exit`).toMatch(new RegExp(`(exit code: |Exited \\(|\\(exit |echo \\$\\? )${e.exit}\\b`))
    }
  })
  it('links to written units', () => {
    const written = new Set(docker.units.filter((u) => u.status !== 'planned').map((u) => u.id))
    for (const e of GUIDE) expect(written.has(e.unit), e.unit).toBe(true)
  })
})
