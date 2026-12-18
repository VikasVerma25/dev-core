import { useState } from 'react'
import { LensSwitch, type LensId } from '../../../../src/engine/Lens'
import { Player } from '../../../../src/engine/Player'
import { Recorded } from '../../../../src/engine/Recorded'
import { CHAIN, hops, SCENARIOS, type Scenario } from './model'
import './chain.css'

const raw = import.meta.glob('../../recorded/run-trace/*.txt', { query: '?raw', import: 'default', eager: true }) as Record<string, string>
const file = (n: string) => raw[`../../recorded/run-trace/${n}.txt`]
const ENV = 'Docker 29.10.2 · 2026-12-18'

export function CallChainLab({ scenario, onScenario, locked, lens, onLens }: {
  scenario: Scenario
  onScenario: (s: Scenario) => void
  locked: boolean
  lens: LensId
  onLens: (l: LensId) => void
}) {
  const [step, setStep] = useState(0)
  const path = hops(scenario)
  const done = step >= path.length - 1
  const reached = path.slice(0, step + 1)
  const pick = (s: Scenario) => { setStep(0); onScenario(s) }
  const failed = scenario.stage !== 'app' || scenario.exitCode !== 0

  return (
    <section className="panel lab chainlab" aria-label="docker run call chain" data-locked={locked || undefined}>
      <header className="lab-head">
        <h2>docker run, step by step</h2>
        <span className="badge recorded" title="Every scenario was recorded on Docker 29.10.2">Matches a recording</span>
        <LensSwitch value={lens} onChange={onLens} />
      </header>

      <div className="lab-body" inert={locked || undefined}>
        <fieldset className="chain-controls">
          <legend>What goes wrong</legend>
          {SCENARIOS.map((s) => (
            <button key={s.id} type="button" className="clay-btn" aria-pressed={scenario.id === s.id} onClick={() => pick(s)}>{s.label}</button>
          ))}
        </fieldset>

        <div className="canvas">
          <ol className="chain">
            {CHAIN.map((c) => {
              const at = reached.includes(c.id)
              const skipped = c.id === 'registry' && !scenario.pulls
              const stop = done && c.id === scenario.stage
              return (
                <li key={c.id} data-at={at || undefined} data-skip={skipped || undefined} data-stop={stop || undefined} data-fail={(stop && failed) || undefined}>
                  <b>{c.name}</b>
                  <small>{skipped ? 'Not contacted: the image is already on this host' : c.job}</small>
                  {stop && <span className="chain-verdict">{c.id === 'app' ? `exit code ${scenario.exitCode} from the app itself` : `refused here · exit code ${scenario.exitCode}`}</span>}
                </li>
              )
            })}
          </ol>
          <Player count={path.length} index={step} onIndex={setStep} label="docker run" interval={900} />
        </div>

        {done && <Recorded title={`Recording: ${scenario.recording}`} env={ENV} text={file(scenario.recording)} />}

        {lens === 'production' && (
          <div className="canvas internals">
            <p><b>Where start-up time goes.</b> A warm <code>docker run</code> of a trivial command took about 0.3 s here. The first run of an image that was not on the host took 3.4 s, almost all of it pulling. Scaling out to a fresh server pays the pull.</p>
            <Recorded title="Warm runs, then a cold run that has to pull" env={ENV} text={file('03-timing')} />
            <Recorded title="One run as dockerd reports it (docker events)" env={ENV} text={file('04-events')} />
          </div>
        )}

        {lens === 'internals' && (
          <div className="canvas internals">
            <p>
              <b>What runc receives:</b> an OCI <i>bundle</i>, a directory with a <code>config.json</code> (command, namespaces,
              limits, capabilities) and the container's root filesystem. runc creates the container, starts the process and
              exits; the shim stays as the process's parent.
            </p>
            <Recorded title="The bundle of a running container, and runc's view of it" env={ENV} text={file('02-bundle')} />
          </div>
        )}
      </div>
    </section>
  )
}
