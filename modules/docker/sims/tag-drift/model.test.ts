import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { play } from './model'

const rec = (n: string) => readFileSync(new URL(`../../recorded/image-anatomy/${n}.txt`, import.meta.url), 'utf8')
const after = (t: string, needle: string) => t.split(needle)[1].split('\n')[1]

describe('tag model matches the recorded pushes (Docker 29.10.2, registry:2)', () => {
  const t = rec('03-tag-vs-digest')
  it('the same tag pushed twice gets two digests', () => {
    const d = [...t.matchAll(/latest: digest: (sha256:\w+)/g)].map((m) => m[1])
    expect(d).toHaveLength(2)
    expect(d[0]).not.toBe(d[1])
  })
  it('running the tag after the second push gives v2; the first digest still gives v1', () => {
    expect(after(t, 'docker run --rm localhost:5099/tally:latest')).toBe('v2')
    expect(after(t, '# pinned by digest').trim()).toBe('v1')
    const steps = [{ kind: 'push', version: 'v1', tags: ['latest'] }, { kind: 'push', version: 'v2', tags: ['latest'] }, { kind: 'deploy', env: 'x' }] as const
    expect(play('latest', [...steps])[0].runs).toBe('v2')
    expect(play('digest', [...steps])[0].runs).toBe('v1')
  })
  it('the story: latest drifts, a version tag or digest does not', () => {
    expect(play('latest').map((d) => d.runs)).toEqual(['v1', 'v2'])
    expect(play('version').map((d) => d.runs)).toEqual(['v1', 'v1'])
    expect(play('digest').map((d) => d.runs)).toEqual(['v1', 'v1'])
  })
  it('layers are shared with the base image', () => {
    const l = rec('02-layers')
    const mine = l.split("devcore-anat:v1\n")[2].split('\n$')[0].trim().split('\n')
    const base = l.split("alpine:3.21\n")[1].trim().split('\n')
    expect(mine[0]).toBe(base[0])
    expect(mine).toHaveLength(2)
  })
})
