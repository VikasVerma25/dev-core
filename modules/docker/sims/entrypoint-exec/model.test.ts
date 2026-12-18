import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { start, type Script } from './model'

const rec = (n: string) => readFileSync(new URL(`../../recorded/crlf/${n}.txt`, import.meta.url), 'utf8')
const exit = (t: string) => Number(/\(exit (\d+)\)/.exec(t)![1])
const base: Script = { eol: 'lf', shebang: '/bin/sh', executable: true, via: 'exec' }

describe('entrypoint model matches recordings (Docker 29.10.2)', () => {
  const cases: [string, Partial<Script>][] = [['01-symptom', { eol: 'crlf' }], ['03-missing-interpreter', { shebang: '/bin/bash' }], ['05-fixed', {}]]
  for (const [file, over] of cases) {
    it(file, () => {
      const t = rec(file), o = start({ ...base, ...over })
      expect(t).toContain(o.output)
      expect(exit(t)).toBe(o.exit)
    })
  }
  it('the first line really ends in \\r', () => {
    expect(rec('02-bytes')).toMatch(/s +h +\\r +\\n/)
  })
  it('via sh, the output carries a \\r', () => {
    expect(rec('04-via-sh')).toMatch(/y +\\r +\\n/)
    expect(start({ ...base, eol: 'crlf', via: 'sh' }).output).toContain('\\r')
  })
  it('no exec bit: 126, as recorded in the docker run unit', () => {
    const t = readFileSync(new URL('../../recorded/run-trace/09-err-notexec.txt', import.meta.url), 'utf8')
    expect(t).toContain('permission denied')
    expect(t).toContain('exit code: 126')
    expect(start({ ...base, executable: false }).exit).toBe(126)
  })
})
