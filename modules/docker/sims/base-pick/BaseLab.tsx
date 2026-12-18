import { LensSwitch, type LensId } from '../../../../src/engine/Lens'
import { Recorded } from '../../../../src/engine/Recorded'
import { BASES, check, type Needs } from './model'
import '../packet-path/packet.css'
import '../data-survival/storage.css'

const raw = import.meta.glob('../../recorded/base-images/*.txt', { query: '?raw', import: 'default', eager: true }) as Record<string, string>
const file = (n: string) => raw[`../../recorded/base-images/${n}.txt`]
const ENV = 'Docker 29.10.2 · linux/amd64 · 2026-12-18'
const NEEDS: Record<keyof Needs, string> = {
  python312: 'Tally pins Python 3.12',
  manylinuxWheels: 'a dependency only ships manylinux (glibc) wheels',
  shellForDebugging: 'on-call wants docker exec … sh',
}

export function BaseLab({ needs, onChange, locked, lens, onLens }: {
  needs: Needs
  onChange: (n: Needs) => void
  locked: boolean
  lens: LensId
  onLens: (l: LensId) => void
}) {
  return (
    <section className="panel lab baselab" aria-label="Base image lab" data-locked={locked || undefined}>
      <header className="lab-head">
        <h2>Which base fits Tally?</h2>
        <span className="badge recorded" title="Sizes and contents recorded on Docker 29.10.2">Matches a recording</span>
        <LensSwitch value={lens} onChange={onLens} />
      </header>

      <div className="lab-body" inert={locked || undefined}>
        <fieldset className="pk-controls">
          <legend>Requirements</legend>
          {(Object.keys(NEEDS) as (keyof Needs)[]).map((k) => (
            <button key={k} type="button" className="clay-btn" aria-pressed={needs[k]} onClick={() => onChange({ ...needs, [k]: !needs[k] })}>{NEEDS[k]}</button>
          ))}
        </fieldset>

        <div className="canvas">
          <div className="table-wrap">
            <table className="st-grid">
              <thead>
                <tr><th scope="col">base</th><th scope="col">size</th><th scope="col">shell</th><th scope="col">libc</th><th scope="col">fits?</th></tr>
              </thead>
              <tbody>
                {BASES.map((b) => {
                  const why = check(b, needs)
                  return (
                    <tr key={b.ref}>
                      <th scope="row"><code>{b.ref}</code></th>
                      <td>{b.sizeMB >= 1000 ? `${(b.sizeMB / 1000).toFixed(2)} GB` : `${b.sizeMB} MB`}</td>
                      <td>{b.shell ? 'yes' : 'no'}</td>
                      <td>{b.libc}</td>
                      <td><span className="st-cell" data-kept={why.length === 0 || undefined} title={why.join('; ')}>{why.length === 0 ? 'yes' : why[0]}</span></td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>

        <Recorded title="Recording: sizes" env={ENV} text={file('01-sizes')} />

        {lens === 'production' && (
          <div className="canvas internals">
            <p><b>Smaller is not free.</b> Fewer packages mean less to patch and scan, but also fewer tools when something breaks. Common middle ground: a slim image for production, or distroless with its <code>:debug</code> variant (busybox shell) kept for incidents. Rebuild regularly with <code>--pull</code> so base fixes reach you; if you pin by digest, update the pin deliberately.</p>
          </div>
        )}

        {lens === 'internals' && (
          <div className="canvas internals">
            <p><b>libc decides which binaries fit.</b> Python wheels with C code are built per libc: <code>manylinux</code> for glibc, <code>musllinux</code> for musl. On alpine, pip looks for musllinux wheels; if a package has none, pip builds from source, which needs compilers in the image.</p>
            <Recorded title="Wheel tags pip accepts on slim vs alpine" env={ENV} text={file('03-libc-wheels')} />
          </div>
        )}
      </div>
    </section>
  )
}
