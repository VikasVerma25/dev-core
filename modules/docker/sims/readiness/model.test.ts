import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { ITEMS, score } from './model'

const rec = (n: string) => readFileSync(new URL(`../../recorded/production/${n}.txt`, import.meta.url), 'utf8')
const state = (id: string) => ITEMS.find((i) => i.id === id)!

describe('readiness states match recordings (Docker 29.10.2)', () => {
  const review = rec('01-review'), run = rec('02-run-limits'), sbom = rec('03-sbom')
  it('image items', () => {
    expect(review).toMatch(/^FROM python:3\.12-slim$/m) // before: tag only
    expect(review).toMatch(/^FROM python:3\.12-slim@sha256:/m) // after: digest
    expect(state('pin')).toMatchObject({ before: 'fail', after: 'pass' })
    expect(review).toContain('uid=0(root) gid=0(root)')
    expect(review).toContain('uid=10001 gid=0(root)') // why "after" is only partial
    expect(state('user')).toMatchObject({ before: 'fail', after: 'partial' })
    expect(review).toContain('Healthcheck=null')
    expect(review).toContain('"Test":["CMD","python"')
  })
  it('run items', () => {
    expect(run).toContain('healthy')
    expect(run).toContain('ReadonlyRootfs=true CapDrop=[ALL] Memory=268435456 PidsLimit=100 Restart=on-failure:5 Log=map[max-file:3 max-size:10m]')
    expect(run).toContain('Read-only file system')
  })
  it('sbom', () => {
    expect(sbom).toContain('(exit 0)')
    expect(sbom).toMatch(/^107$/m)
    for (const p of ['flask', 'requests', 'openssl', 'libc6']) expect(sbom).toContain(`"name": "${p}"`)
  })
  it('scores', () => {
    expect(score('before')).toBe(0)
    expect(score('after')).toBe(8)
  })
})
