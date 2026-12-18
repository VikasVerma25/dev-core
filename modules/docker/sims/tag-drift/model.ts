// Which version does each environment run? A registry maps tags to digests; a push moves the tag, a digest never
// changes. Checked against the recorded push / run sequence (model.test.ts).
export type RefStyle = 'latest' | 'version' | 'digest' // tally:latest, tally:v1, tally@sha256:…
export type Step =
  | { kind: 'push'; version: string; tags: string[] }
  | { kind: 'deploy'; env: string }

export const STORY: Step[] = [
  { kind: 'push', version: 'v1', tags: ['latest', 'v1'] },
  { kind: 'deploy', env: 'staging' },
  { kind: 'push', version: 'v2', tags: ['latest', 'v2'] }, // Friday's release candidate, pushed by CI
  { kind: 'deploy', env: 'production' }, // approved version: the one tested in staging
]

export interface Deploy { env: string; ref: string; runs: string }

// The operator deploys the version tested in staging (v1) using the given reference style.
export function play(style: RefStyle, steps = STORY, approved = 'v1'): Deploy[] {
  const tags = new Map<string, string>() // tag -> version (a digest is just the version's own id here)
  const ref = style === 'latest' ? 'tally:latest' : style === 'version' ? `tally:${approved}` : `tally@sha256:<${approved}>`
  const out: Deploy[] = []
  for (const s of steps) {
    if (s.kind === 'push') s.tags.forEach((t) => tags.set(t, s.version))
    else out.push({ env: s.env, ref, runs: style === 'digest' ? approved : tags.get(style === 'latest' ? 'latest' : approved)! })
  }
  return out
}
