// Build cache model (Simulated) of ONE build stage. Mirrors the documented rules, and model.test.ts checks it
// against six recorded builds (Docker 29.10.2, BuildKit):
// - each instruction's cache key = parent key + instruction text (+ copied files for COPY, + base digest for FROM)
// - RUN is keyed by its command string only, never by what it downloads
// - a miss invalidates every later instruction that builds on it in this stage (their parent key changed)
// - CMD only records image settings: BuildKit shows no build step for it
// Simplifications (shown to learners in the lab):
// - one stage only; with multi-stage builds, stages that do not depend on the changed one can stay cached
// - files carry a version number instead of a content + metadata checksum (mode/ownership changes are not modelled)
// - the base image is one version number standing in for the digest the tag resolves to
// - .dockerignore is modelled only for .git/; no --no-cache, --pull, cache mounts or remote cache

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
  base?: number // version of the image the FROM tag currently resolves to
  ignored: string[] // .dockerignore entries
  cache: ReadonlySet<string> // keys produced by earlier builds
}

export type Reason = 'cache-hit' | 'first-time' | 'files-changed' | 'parent-changed' | 'text-changed' | 'base-changed'

export interface StepResult {
  id: string
  key: string
  cached: boolean
  reason: Reason
  changedFiles: string[]
}

export const contextFiles = (files: Record<string, number>, ignored: string[]) =>
  Object.keys(files).filter((f) => !ignored.includes(f))

export function build({ steps, files, ignored, cache, base = 0 }: BuildInput): StepResult[] {
  const results: StepResult[] = []
  let parent = 'scratch'
  let parentMissed = false
  for (const s of steps) {
    if (s.kind === 'CMD') continue
    const copied = s.kind === 'COPY' ? expand(s.copies ?? [], files, ignored) : []
    const digest = s.kind === 'FROM' ? `base@${base}` : copied.map((f) => `${f}@${files[f]}`).join(',')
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
  if (s.kind === 'FROM' && [...cache].some((k) => k.startsWith(`${parent}>${s.text}#`))) return 'base-changed'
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
