import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { reach, type Bind, type Client, type Publish } from './model'

const rec = (n: string) => readFileSync(new URL(`../../recorded/ports/${n}.txt`, import.meta.url), 'utf8')
// Each case: recording, the request's URL fragment in it, and the setup it was made with.
const CASES: [string, string, Publish, Bind, Client][] = [
  ['01-not-published', 'localhost:8000', 'none', 'any', 'host-localhost'],
  ['01-not-published', '172.18.0.2:8000', 'none', 'any', 'host-container-ip'],
  ['02-published', 'localhost:8000', 'all', 'any', 'host-localhost'],
  ['03-listens-on-loopback', 'localhost:8001', 'all', 'loopback', 'host-localhost'],
  ['04-expose', 'localhost:327', 'random', 'any', 'host-localhost'], // -P picks a random port (32768 or 32769 so far)
  ['05-loopback-only', '127.0.0.1:8002', 'loopback', 'any', 'host-localhost'],
  ['05-loopback-only', '<host-ip>:8002', 'loopback', 'any', 'host-network-ip'],
  ['06-localhost-inside', 'localhost:8003', 'all', 'any', 'container-localhost'],
  ['06-localhost-inside', 'host.docker.internal:8003', 'all', 'any', 'container-host-gateway'],
]

// The output that follows the command line containing `url`.
const answer = (text: string, url: string) => {
  const lines = text.split('\n')
  const i = lines.findIndex((l) => l.startsWith('$') && l.includes(`//${url}`))
  return lines[i + 1]
}

describe('reachability model matches recorded requests (Docker 29.10.2)', () => {
  for (const [file, url, publish, bind, client] of CASES) {
    it(`${file}: ${url}`, () => {
      const out = answer(rec(file), url)
      const r = reach(publish, bind, client)
      expect(/status.*ok/.test(out)).toBe(r.ok)
      if (!r.ok) expect(out).toContain(r.error!.split(' ').at(-1)) // "refused" / "peer"
    })
  }
})
