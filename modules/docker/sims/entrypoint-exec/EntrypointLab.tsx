import { LensSwitch, type LensId } from '../../../../src/engine/Lens'
import { Recorded } from '../../../../src/engine/Recorded'
import { start, type Script } from './model'
import '../packet-path/packet.css'
import './entry.css'

const raw = import.meta.glob('../../recorded/crlf/*.txt', { query: '?raw', import: 'default', eager: true }) as Record<string, string>
const file = (n: string) => raw[`../../recorded/crlf/${n}.txt`]
const ENV = 'Docker 29.10.2 · alpine:3.21 · 2026-12-18'

const recordingFor = (s: Script) => {
  if (!s.executable) return undefined
  if (s.via === 'sh') return s.eol === 'crlf' && s.shebang === '/bin/sh' ? '04-via-sh' : undefined
  if (s.eol === 'crlf') return s.shebang === '/bin/sh' ? '01-symptom' : undefined
  return s.shebang === '/bin/bash' ? '03-missing-interpreter' : '05-fixed'
}

export function EntrypointLab({ s, onChange, locked, lens, onLens }: {
  s: Script
  onChange: (s: Script) => void
  locked: boolean
  lens: LensId
  onLens: (l: LensId) => void
}) {
  const o = start(s)
  const rec = recordingFor(s)
  const set = (p: Partial<Script>) => onChange({ ...s, ...p })
  const nl = s.eol === 'crlf' ? '␍␊' : '␊'
  const btn = (pressed: boolean, label: string, on: () => void) => <button key={label} type="button" className="clay-btn" aria-pressed={pressed} onClick={on}>{label}</button>

  return (
    <section className="panel lab entrylab" aria-label="Entrypoint lab" data-locked={locked || undefined}>
      <header className="lab-head">
        <h2>Why won't it start?</h2>
        <span className={`badge ${rec ? 'recorded' : 'simulated'}`} title={rec ? 'This case was recorded on Docker 29.10.2' : 'Follows the execve rules; not recorded with this file'}>
          {rec ? 'Matches a recording' : 'Simulated'}
        </span>
        <LensSwitch value={lens} onChange={onLens} />
      </header>

      <div className="lab-body" inert={locked || undefined}>
        <fieldset className="pk-controls">
          <legend>entrypoint.sh line endings</legend>
          {btn(s.eol === 'lf', 'LF (Linux)', () => set({ eol: 'lf' }))}
          {btn(s.eol === 'crlf', 'CRLF (Windows)', () => set({ eol: 'crlf' }))}
        </fieldset>
        <fieldset className="pk-controls">
          <legend>First line</legend>
          {btn(s.shebang === '/bin/sh', '#!/bin/sh', () => set({ shebang: '/bin/sh' }))}
          {btn(s.shebang === '/bin/bash', '#!/bin/bash', () => set({ shebang: '/bin/bash' }))}
          {btn(!s.executable, 'no chmod +x', () => set({ executable: !s.executable }))}
        </fieldset>
        <fieldset className="pk-controls">
          <legend>Dockerfile</legend>
          {btn(s.via === 'exec', 'ENTRYPOINT ["/entrypoint.sh"]', () => set({ via: 'exec' }))}
          {btn(s.via === 'sh', 'ENTRYPOINT ["sh", "/entrypoint.sh"]', () => set({ via: 'sh' }))}
        </fieldset>

        <div className="canvas">
          <div className="file-title">entrypoint.sh (bytes made visible) · image: alpine:3.21</div>
          <pre className="entry-file">
            <span>{s.shebang}</span><span className="entry-eol" data-bad={s.eol === 'crlf' || undefined}>{nl}</span>{'\n'}
            <span>echo "starting tally"</span><span className="entry-eol" data-bad={s.eol === 'crlf' || undefined}>{nl}</span>
          </pre>
          <pre className="entry-out">$ docker run --rm tally{'\n'}{o.output}{'\n'}(exit {o.exit})</pre>
          <p className="pk-why" role="status" data-ok={(o.exit === 0 && !o.output.includes('\\r')) || undefined}>{o.why}</p>
        </div>

        {rec && <Recorded title={`Recording: ${rec}`} env={ENV} text={file(rec)} />}

        {lens === 'production' && (
          <div className="canvas internals">
            <p><b>Stop it at the source:</b> a <code>.gitattributes</code> line such as <code>*.sh text eol=lf</code> makes Git check shell scripts out with LF on every machine; <code>core.autocrlf</code> only applies to paths without such attributes. Add a CI check (for example, fail if <code>grep -l $'\r'</code> finds a script) and keep <code>sed -i 's/\r$//'</code> or <code>dos2unix</code> for emergencies.</p>
          </div>
        )}

        {lens === 'internals' && (
          <div className="canvas internals">
            <p><b>Whose file is missing?</b> To run a script, the kernel reads its <code>#!</code> line and executes that interpreter. If the interpreter path does not exist, execve fails with ENOENT, and the error is reported against the script. A trailing <code>\r</code> makes the path <code>/bin/sh\r</code>.</p>
            <Recorded title="The first line, byte by byte" env={ENV} text={file('02-bytes')} />
          </div>
        )}
      </div>
    </section>
  )
}
