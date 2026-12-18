import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { build, type Instruction } from './model'

const FROM: Instruction = { id: 'from', kind: 'FROM', text: 'FROM python:3.12-slim', cost: 1, sizeMB: 0 }
const WORKDIR: Instruction = { id: 'wd', kind: 'WORKDIR', text: 'WORKDIR /app', cost: 0, sizeMB: 0 }
const COPY_REQ: Instruction = { id: 'req', kind: 'COPY', text: 'COPY requirements.txt .', copies: ['requirements.txt'], cost: 0, sizeMB: 0 }
const COPY_ALL: Instruction = { id: 'all', kind: 'COPY', text: 'COPY . .', copies: ['.'], cost: 0, sizeMB: 0 }
const PIP: Instruction = { id: 'pip', kind: 'RUN', text: 'RUN pip install -r requirements.txt', cost: 8, sizeMB: 0 }
const CMD: Instruction = { id: 'cmd', kind: 'CMD', text: 'CMD ["python", "app.py"]', cost: 0, sizeMB: 0 }

const files = { 'app.py': 0, 'requirements.txt': 0, '.git/': 0 }

function twoBuilds(steps: Instruction[], edit: string, ignored: string[] = []) {
  const first = build({ steps, files, ignored, cache: new Set() })
  const cache = new Set(first.map((r) => r.key))
  return build({ steps, files: { ...files, [edit]: 1 }, ignored, cache })
}

const status = (rs: ReturnType<typeof build>) => rs.map((r) => (r.cached ? 'hit' : r.reason))

describe('build cache model', () => {
  it('CMD is settings only and produces no build step', () => {
    const rs = build({ steps: [FROM, CMD], files, ignored: [], cache: new Set() })
    expect(rs.map((r) => r.id)).toEqual(['from'])
  })

  it('first build misses everything', () => {
    const rs = build({ steps: [FROM, WORKDIR, CMD], files, ignored: [], cache: new Set() })
    expect(rs.every((r) => !r.cached)).toBe(true)
    expect(rs[0].reason).toBe('first-time')
  })

  it('unchanged rebuild hits everything', () => {
    const steps = [FROM, WORKDIR, COPY_ALL, PIP, CMD]
    const first = build({ steps, files, ignored: [], cache: new Set() })
    const again = build({ steps, files, ignored: [], cache: new Set(first.map((r) => r.key)) })
    expect(again.every((r) => r.cached)).toBe(true)
  })

  it('naive order: editing app.py busts COPY . . and everything after it', () => {
    expect(status(twoBuilds([FROM, WORKDIR, COPY_ALL, PIP, CMD], 'app.py'))).toEqual([
      'hit', 'hit', 'files-changed', 'parent-changed',
    ])
  })

  it('dependency-first order: editing app.py keeps pip install cached', () => {
    expect(status(twoBuilds([FROM, WORKDIR, COPY_REQ, PIP, COPY_ALL, CMD], 'app.py'))).toEqual([
      'hit', 'hit', 'hit', 'hit', 'files-changed',
    ])
  })

  it('changing requirements.txt reinstalls deps even with good ordering', () => {
    const rs = twoBuilds([FROM, WORKDIR, COPY_REQ, PIP, COPY_ALL, CMD], 'requirements.txt')
    expect(status(rs).slice(2, 4)).toEqual(['files-changed', 'parent-changed'])
  })

  it('.git changes bust COPY . . unless ignored', () => {
    const steps = [FROM, WORKDIR, COPY_ALL, CMD]
    expect(twoBuilds(steps, '.git/')[2].changedFiles).toEqual(['.git/'])
    expect(twoBuilds(steps, '.git/', ['.git/']).every((r) => r.cached)).toBe(true)
  })

  it('RUN is keyed by its text only', () => {
    const rs = twoBuilds([FROM, PIP], 'requirements.txt') // requirements never copied in
    expect(rs.every((r) => r.cached)).toBe(true)
  })

  it('reordering steps misses from the first moved step', () => {
    const first = build({ steps: [FROM, WORKDIR, COPY_ALL, PIP], files, ignored: [], cache: new Set() })
    const rs = build({ steps: [FROM, COPY_ALL, WORKDIR, PIP], files, ignored: [], cache: new Set(first.map((r) => r.key)) })
    expect(status(rs)).toEqual(['hit', 'text-changed', 'parent-changed', 'parent-changed'])
  })
})

// ---- Checked against real builds (recorded/build-cache, Docker 29.10.2 + BuildKit) ----

const NAIVE = [FROM, WORKDIR, COPY_ALL, PIP, CMD]
const ORDERED = [FROM, WORKDIR, COPY_REQ, PIP, COPY_ALL, CMD]

// "#7 [3/4] COPY . ." + later "#7 CACHED" -> { 'COPY . .': true }. FROM is skipped: BuildKit never prints CACHED for it.
function recordedCache(name: string) {
  const log = readFileSync(new URL(`../../recorded/build-cache/${name}.log`, import.meta.url), 'utf8')
  const steps = new Map<string, string>()
  for (const m of log.matchAll(/^#(\d+) \[\d+\/\d+\] (.+)$/gm)) if (!m[2].startsWith('FROM')) steps.set(m[1], m[2].trim())
  return Object.fromEntries([...steps].map(([n, text]) => [text, new RegExp(`^#${n} CACHED$`, 'm').test(log)]))
}

function modelCache(steps: Instruction[], change: string, ignored: string[] = []) {
  const f0 = { ...files }
  const first = build({ steps, files: f0, ignored, cache: new Set() })
  const cache = new Set(first.map((r) => r.key))
  const second = change === 'base'
    ? build({ steps, files: f0, ignored, cache, base: 1 })
    : build({ steps, files: { ...f0, [change]: 1 }, ignored, cache })
  return Object.fromEntries(second.filter((r) => r.id !== 'from').map((r) => [steps.find((s) => s.id === r.id)!.text.replace(/^(\w+) /, '$1 '), r.cached]))
}

describe('build cache model matches recorded builds', () => {
  const cases: [string, Instruction[], string, string[]?][] = [
    ['02-naive-after-app-edit', NAIVE, 'app.py'],
    ['04-ordered-after-app-edit', ORDERED, 'app.py'],
    ['08-ordered-after-requirements-edit', ORDERED, 'requirements.txt'],
    ['09b-naive-after-git-change', NAIVE, '.git/'],
    ['10b-naive-dockerignore-after-git-change', NAIVE, '.git/', ['.git/']],
    ['11b-base-after-upstream-update', ORDERED, 'base'],
  ]
  for (const [name, steps, change, ignored] of cases) {
    it(name, () => expect(modelCache(steps, change, ignored)).toEqual(recordedCache(name)))
  }
})
