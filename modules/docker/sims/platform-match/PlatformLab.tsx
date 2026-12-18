import { LensSwitch, type LensId } from '../../../../src/engine/Lens'
import { Recorded } from '../../../../src/engine/Recorded'
import { runImage, type Arch, type Setup } from './model'
import '../packet-path/packet.css'
import '../entrypoint-exec/entry.css'

const raw = import.meta.glob('../../recorded/multi-arch/*.txt', { query: '?raw', import: 'default', eager: true }) as Record<string, string>
const file = (n: string) => raw[`../../recorded/multi-arch/${n}.txt`]
const ENV = 'Docker 29.10.2 · x86_64 host · no emulation · 2026-12-18'

const recordingFor = (s: Setup) => {
  if (s.host !== 'amd64' || s.emulation) return undefined
  const multi = s.imageHas.length === 2
  if (multi && s.requested === 'arm64') return '02-exec-format'
  if (multi && s.requested !== 'arm64') return '04-multi-platform'
  if (s.imageHas[0] === 'arm64' && s.requested === null) return '03-cross-build'
}
const IMAGES: { label: string; has: Arch[] }[] = [
  { label: 'built on an ARM laptop (arm64 only)', has: ['arm64'] },
  { label: 'built on the x86 CI server (amd64 only)', has: ['amd64'] },
  { label: 'multi-platform (amd64 + arm64)', has: ['amd64', 'arm64'] },
]

export function PlatformLab({ s, onChange, locked, lens, onLens }: {
  s: Setup
  onChange: (s: Setup) => void
  locked: boolean
  lens: LensId
  onLens: (l: LensId) => void
}) {
  const o = runImage(s)
  const rec = recordingFor(s)
  const set = (p: Partial<Setup>) => onChange({ ...s, ...p })
  const same = (a: Arch[], b: Arch[]) => a.length === b.length && a.every((x) => b.includes(x))

  return (
    <section className="panel lab platformlab" aria-label="Platform lab" data-locked={locked || undefined}>
      <header className="lab-head">
        <h2>Will it run here?</h2>
        <span className={`badge ${rec ? 'recorded' : 'simulated'}`} title={rec ? 'Recorded on an x86_64 host without emulation' : 'Follows the platform rules; not recorded'}>
          {rec ? 'Matches a recording' : 'Simulated'}
        </span>
        <LensSwitch value={lens} onChange={onLens} />
      </header>

      <div className="lab-body" inert={locked || undefined}>
        <fieldset className="pk-controls">
          <legend>The image tally:1 was</legend>
          {IMAGES.map((i) => <button key={i.label} type="button" className="clay-btn" aria-pressed={same(s.imageHas, i.has)} onClick={() => set({ imageHas: i.has })}>{i.label}</button>)}
        </fieldset>
        <fieldset className="pk-controls">
          <legend>The server runs on</legend>
          {(['amd64', 'arm64'] as Arch[]).map((h) => <button key={h} type="button" className="clay-btn" aria-pressed={s.host === h} onClick={() => set({ host: h })}>{h === 'amd64' ? 'x86_64 (amd64)' : 'ARM (arm64)'}</button>)}
          <button type="button" className="clay-btn" aria-pressed={s.emulation} onClick={() => set({ emulation: !s.emulation })}>QEMU emulation installed</button>
        </fieldset>
        <fieldset className="pk-controls">
          <legend>docker run</legend>
          <button type="button" className="clay-btn" aria-pressed={s.requested === null} onClick={() => set({ requested: null })}>no --platform</button>
          {(['amd64', 'arm64'] as Arch[]).map((a) => <button key={a} type="button" className="clay-btn" aria-pressed={s.requested === a} onClick={() => set({ requested: a })}>--platform linux/{a}</button>)}
        </fieldset>

        <div className="canvas">
          <pre className="entry-out">$ docker run --rm {s.requested ? `--platform linux/${s.requested} ` : ''}tally:1{'\n'}{o.output}</pre>
          <p className="pk-why" role="status" data-ok={o.ok || undefined}>
            {o.picked && <b>Runs the {o.picked} variant. </b>}{o.why}
          </p>
        </div>

        {rec && <Recorded title={`Recording: ${rec}`} env={ENV} text={file(rec)} />}

        {lens === 'production' && (
          <div className="canvas internals">
            <p><b>Build for where it runs.</b> In CI, build with <code>--platform linux/amd64,linux/arm64</code> (or just the server's platform) and push; the server picks its variant. Check with <code>docker buildx imagetools inspect &lt;image&gt;</code> before deploying.</p>
            <p>Emulation lets an x86 builder produce arm64 images, but RUN steps under QEMU can be much slower than native. For compiled languages, cross-compile in a stage pinned to <code>--platform=$BUILDPLATFORM</code> using <code>TARGETOS</code>/<code>TARGETARCH</code>.</p>
          </div>
        )}

        {lens === 'internals' && (
          <div className="canvas internals">
            <p><b>How one name holds several images:</b> the tag points to an index (manifest list) with one manifest per platform. Pulling picks the entry matching the host, or the one <code>--platform</code> asks for. The kernel then executes the program; foreign machine code fails with <i>exec format error</i> unless a binfmt_misc handler (such as QEMU) is registered for it.</p>
            <Recorded title="alpine:3.21 lists eight platforms (plus attestations)" env={ENV} text={file('01-platforms')} />
          </div>
        )}
      </div>
    </section>
  )
}
