// Build cache model (Simulated). Mirrors the documented rules:
// - each instruction's cache key = parent key + instruction text (+ contents of copied files for COPY)
// - RUN is keyed by its command string only, never by what it downloads
// - the first miss invalidates every later step (their parent key changed)
// - CMD only records image settings: BuildKit shows no build step for it (recorded run, Docker 29.10.2)

export type Kind = 'FROM' | 'WORKDIR' | 'COPY' | 'RUN' | 'CMD'

export interface Instruction {
  id: string
  kind: Kind
  text: string
  copies?: string[] // COPY sources: file names, or '.' for the whole build context
  cost: number // relative build work, illustrative
  sizeMB: number // layer size, illustrative
}

export interface BuildInput {
  steps: Instruction[]
  files: Record<string, number> // file name -> content version
  ignored: string[] // .dockerignore entries
  cache: ReadonlySet<string> // keys produced by earlier builds
}

export type Reason = 'cache-hit' | 'first-time' | 'files-changed' | 'parent-changed' | 'text-changed'

export interface StepResult {
  id: string
  key: string
  cached: boolean
  reason: Reason
  changedFiles: string[]
}

export const contextFiles = (files: Record<string, number>, ignored: string[]) =>
  Object.keys(files).filter((f) => !ignored.includes(f))

export function build({ steps, files, ignored, cache }: BuildInput): StepResult[] {
  const results: StepResult[] = []
  let parent = 'scratch'
  let parentMissed = false
  for (const s of steps) {
    if (s.kind === 'CMD') continue
    const copied = s.kind === 'COPY' ? expand(s.copies ?? [], files, ignored) : []
    const digest = copied.map((f) => `${f}@${files[f]}`).join(',')
    const key = `${parent}>${s.text}#${digest}`
    const cached = cache.has(key)
    results.push({
      id: s.id,
      key,
      cached,
      reason: cached ? 'cache-hit' : explain(s, parent, parentMissed, copied, files, cache),
      changedFiles: cached ? [] : changed(s, parent, copied, files, cache),
    })
    parentMissed ||= !cached
    parent = key
  }
  return results
}

function expand(copies: string[], files: Record<string, number>, ignored: string[]) {
  return copies.includes('.') ? contextFiles(files, ignored) : copies.filter((f) => f in files)
}

// Why did this step miss? Parent first: once a parent misses, nothing below can hit.
function explain(
  s: Instruction,
  parent: string,
  parentMissed: boolean,
  copied: string[],
  files: Record<string, number>,
  cache: ReadonlySet<string>,
): Reason {
  if (parentMissed) return 'parent-changed'
  if (cache.size === 0) return 'first-time'
  if (s.kind === 'COPY' && changed(s, parent, copied, files, cache).length) return 'files-changed'
  const sameParent = [...cache].some((k) => k.startsWith(`${parent}>`))
  return sameParent ? 'text-changed' : 'first-time'
}

// Files whose version differs from the version this step last saw under the same parent and text.
function changed(
  s: Instruction,
  parent: string,
  copied: string[],
  files: Record<string, number>,
  cache: ReadonlySet<string>,
) {
  if (s.kind !== 'COPY') return []
  const prefix = `${parent}>${s.text}#`
  const seen = new Map<string, number>()
  for (const k of cache) {
    if (!k.startsWith(prefix)) continue
    for (const part of k.slice(prefix.length).split(',')) {
      const [f, v] = part.split('@')
      if (f) seen.set(f, Math.max(seen.get(f) ?? -1, Number(v)))
    }
  }
  if (!seen.size) return []
  return copied.filter((f) => seen.get(f) !== files[f])
}
