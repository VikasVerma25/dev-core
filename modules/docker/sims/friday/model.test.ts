import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { allSolved, empty, minutes, SYMPTOMS } from './model'

const rec = (f: string) => readFileSync(new URL(`../../recorded/${f}${f.startsWith('build-cache') ? '.log' : '.txt'}`, import.meta.url), 'utf8')

describe('every clue is a real recording and supports its cause', () => {
  it('clue files exist', () => {
    for (const s of SYMPTOMS) for (const c of s.clues) expect(rec(c.file).length).toBeGreaterThan(0)
  })
  it('api: loopback bind gives a reset, an unpublished port is refused', () => {
    expect(rec('ports/03-listens-on-loopback')).toContain('Running on http://127.0.0.1:8000')
    expect(rec('ports/03-listens-on-loopback')).toContain('Connection reset by peer')
    expect(rec('ports/01-not-published')).toContain('Connection refused')
  })
  it('worker: OOMKilled settles 137; 137 alone does not', () => {
    expect(rec('memory/01-pid1-oom')).toContain('exit=137 OOMKilled=true')
    expect(rec('memory/01-pid1-oom')).toContain('loaded 50 MB of the CSV')
    expect(rec('restarts/01-exit-codes')).toContain('/x137 exit=137 oom=false')
  })
  it('hotfix: naive reruns pip install, ordered caches it; sizes equal', () => {
    expect(rec('build-cache/02-naive-after-app-edit')).toMatch(/#8 DONE 3\.3s/)
    expect(rec('build-cache/04-ordered-after-app-edit')).toMatch(/RUN pip install[\s\S]*#8 CACHED/)
    expect(readFileSync(new URL('../../recorded/build-cache/07-image-sizes.txt', import.meta.url), 'utf8').match(/207MB/g)).toHaveLength(3)
  })
  it('exactly one correct cause each; clock adds up', () => {
    for (const s of SYMPTOMS) expect(s.causes.filter((c) => c.correct)).toHaveLength(1)
    const p = empty()
    p.opened.api = ['port']
    p.answered = { api: 'bind', worker: 'oom', hotfix: 'order' }
    expect(minutes(p)).toBe(2 + 15)
    expect(allSolved(p)).toBe(true)
  })
})
