import { LensSwitch, type LensId } from '../../../../src/engine/Lens'
import { Recorded } from '../../../../src/engine/Recorded'
import { minutes, solved, SYMPTOMS, type Progress, type SymptomId } from './model'
import '../packet-path/packet.css'

const raw = import.meta.glob('../../recorded/{ports,memory,restarts,build-cache}/*.{txt,log}', { query: '?raw', import: 'default', eager: true }) as Record<string, string>
const file = (f: string) => raw[`../../recorded/${f}.txt`] ?? raw[`../../recorded/${f}.log`]
const ENV = 'Recorded in earlier units · Docker 29.10.2'

export function FridayLab({ progress, onChange, active, onActive, clue, onClue, locked, lens, onLens }: {
  progress: Progress
  onChange: (p: Progress) => void
  active: SymptomId
  onActive: (s: SymptomId) => void
  clue: string | null
  onClue: (c: string | null) => void
  locked: boolean
  lens: LensId
  onLens: (l: LensId) => void
}) {
  const s = SYMPTOMS.find((x) => x.id === active)!
  const open = (id: string) => {
    onClue(id)
    if (!progress.opened[active].includes(id)) onChange({ ...progress, opened: { ...progress.opened, [active]: [...progress.opened[active], id] } })
  }
  const answer = (id: string) => onChange({ ...progress, answered: { ...progress.answered, [active]: id } })
  const shown = s.clues.find((c) => c.id === clue)
  const picked = s.causes.find((c) => c.id === progress.answered[active])

  return (
    <section className="panel lab fridaylab" aria-label="Incident lab" data-locked={locked || undefined}>
      <header className="lab-head">
        <h2>Friday, 17:40: three alerts</h2>
        <span className="badge simulated" title="Clues are real recordings from earlier units; the clock's minutes are illustrative">Composed from recordings</span>
        <LensSwitch value={lens} onChange={onLens} />
      </header>

      <div className="lab-body" inert={locked || undefined}>
        <p role="status"><b>Incident clock (simulated): {minutes(progress)} min</b> · solved {SYMPTOMS.filter((x) => solved(progress, x.id)).length} of 3</p>
        <fieldset className="pk-controls">
          <legend>Alert</legend>
          {SYMPTOMS.map((x) => (
            <button key={x.id} type="button" className="clay-btn" aria-pressed={active === x.id} onClick={() => { onActive(x.id); onClue(null) }}>
              {solved(progress, x.id) ? '✓ ' : ''}{x.title}
            </button>
          ))}
        </fieldset>

        <div className="canvas">
          <p>{s.report}</p>
          <fieldset className="pk-controls">
            <legend>Look at</legend>
            {s.clues.map((c) => (
              <button key={c.id} type="button" className="clay-btn" aria-pressed={clue === c.id} onClick={() => open(c.id)}>{c.label} (+{c.minutes} min)</button>
            ))}
          </fieldset>
          <fieldset className="pk-controls">
            <legend>The cause is</legend>
            {s.causes.map((c) => (
              <button key={c.id} type="button" className="clay-btn" aria-pressed={picked?.id === c.id} onClick={() => answer(c.id)}>{c.label}</button>
            ))}
          </fieldset>
          {picked && (
            <p className="pk-why" data-ok={picked.correct || undefined}>
              {picked.correct ? 'Right. ' : 'Not this. '}{picked.why}{picked.correct && <> <b>Fix:</b> {s.fix} <a href={`#/docker/${s.unit}`}>Unit</a></>}
            </p>
          )}
        </div>

        {shown && <Recorded title={`Clue: ${shown.label}`} env={ENV} text={file(shown.file)} />}

        {lens === 'production' && (
          <div className="canvas internals">
            <p><b>Triage order.</b> Customers cannot reach the API: that is the outage, fix it first. The worker failing is data that will be late. The slow hotfix build is what makes every other fix slow, so note it but do not debug it now; roll forward with the fix you have.</p>
          </div>
        )}

        {lens === 'internals' && (
          <div className="canvas internals">
            <p><b>One release, three changes.</b> The app's start line (bind address), the worker's memory limit and the Dockerfile's step order all changed together. Each failure has a single cause, but a release that changes many things at once makes them arrive together and hides which change did what.</p>
          </div>
        )}
      </div>
    </section>
  )
}
