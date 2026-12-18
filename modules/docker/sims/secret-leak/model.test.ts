import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { leaks, type Method } from './model'

const rec = (n: string) => readFileSync(new URL(`../../recorded/secrets/${n}.txt`, import.meta.url), 'utf8')
const count = (t: string, cmd: string) => Number(t.split(cmd)[1].split('\n')[1])

const CASES: [string, Method][] = [['01-build-arg', 'arg'], ['02-copy-then-rm', 'copy-rm'], ['03-env', 'env'], ['04-secret-mount', 'secret-mount']]

describe('secret leak model matches recordings (Docker 29.10.2, buildx 0.39.1)', () => {
  for (const [file, m] of CASES) {
    it(file, () => {
      const t = rec(file), l = leaks(m)
      expect(count(t, 'docker history --no-trunc') > 0).toBe(l.includes('history'))
      expect(count(t, 'docker image inspect') > 0).toBe(l.includes('config'))
      expect(Number(/layers containing the token: (\d+)/.exec(t)![1]) > 0).toBe(l.includes('layers'))
    })
  }
  it('the deleted file is gone from the running container, not from the image', () => {
    expect(rec('02-copy-then-rm')).toMatch(/ls -a \/app\n\.\n\.\.\n/)
  })
})
