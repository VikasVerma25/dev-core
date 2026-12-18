import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { BASES, check, fits } from './model'

const rec = (n: string) => readFileSync(new URL(`../../recorded/base-images/${n}.txt`, import.meta.url), 'utf8')

describe('base image facts match recordings (Docker 29.10.2)', () => {
  const sizes = rec('01-sizes'), contents = rec('02-contents')
  for (const b of BASES.filter((x) => !x.ref.startsWith('scratch'))) {
    it(b.ref, () => {
      const name = b.ref.includes('distroless') ? `${b.ref}:latest` : b.ref
      const mb = /([\d.]+)(MB|GB)/.exec(sizes.split(`${name} `)[1])!
      expect(Number(mb[1]) * (mb[2] === 'GB' ? 1000 : 1)).toBeCloseTo(b.sizeMB, 0)
      if (b.shell) {
        const line = contents.split(`docker run --rm ${b.ref} sh -c '<probe>'`)[1].split('\n')[1]
        expect(line).toBe(`shell=yes pkg-manager=${b.packageManager} packages=${b.packages} libc=${b.libc}`)
      }
    })
  }
  it('distroless and scratch have no shell; distroless ships Python 3.11 on glibc', () => {
    expect(contents.match(/exec: "sh": executable file not found/g)).toHaveLength(2)
    expect(contents).toContain("3.11.2 ('glibc', '2.36')")
    expect(sizes).toContain('devcore-scratch:latest 1.99MB')
  })
  it('alpine Python asks for musllinux wheels, slim for manylinux', () => {
    const t = rec('03-libc-wheels')
    expect(t).toContain('cp312-cp312-manylinux_')
    expect(t).toContain('cp312-cp312-musllinux_')
  })
  it('choices', () => {
    const tally = { python312: true, manylinuxWheels: true, shellForDebugging: true }
    expect(BASES.filter((b) => fits(b, tally)).map((b) => b.ref)).toEqual(['python:3.12', 'python:3.12-slim'])
    expect(check(BASES[3], tally)).toHaveLength(2)
  })
})
