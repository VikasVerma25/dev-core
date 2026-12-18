// shortcut: unit content lives in TSX for the prototype; move prose to MDX when the content pipeline (S2) lands
import { useEffect, useRef, useState } from 'react'
import { Check } from '../../../src/engine/Check'
import type { LensId } from '../../../src/engine/Lens'
import { Predict } from '../../../src/engine/Predict'
import { useUnitProgress } from '../../../src/engine/progress'
import { RungRail, type Rung } from '../../../src/engine/RungRail'
import { Recorded } from '../../../src/engine/Recorded'
import { T } from './T'
const logs = import.meta.glob('../recorded/build-cache/*.log', { query: '?raw', import: 'default', eager: true }) as Record<string, string>
const log = (name: string) => logs[`../recorded/build-cache/${name}.log`]

// Scenarios we actually ran: Dockerfile order + the single change + .dockerignore state -> recording
const NAIVE = 'from,wd,all,pip,cmd'
const ORDERED = 'from,wd,req,pip,all,cmd'
const RECORDINGS: Record<string, [string, string]> = {
  [`${NAIVE}|app.py|false`]: ['02-naive-after-app-edit', 'naive Dockerfile, app.py edited'],
  [`${NAIVE}|app.py|true`]: ['02-naive-after-app-edit', 'naive Dockerfile, app.py edited'],
  [`${ORDERED}|app.py|false`]: ['04-ordered-after-app-edit', 'dependency-first Dockerfile, app.py edited'],
  [`${ORDERED}|app.py|true`]: ['04-ordered-after-app-edit', 'dependency-first Dockerfile, app.py edited'],
  [`${ORDERED}|requirements.txt|false`]: ['08-ordered-after-requirements-edit', 'dependency-first Dockerfile, requirements.txt edited'],
  [`${ORDERED}|requirements.txt|true`]: ['08-ordered-after-requirements-edit', 'dependency-first Dockerfile, requirements.txt edited'],
  [`${NAIVE}|.git/|false`]: ['09b-naive-after-git-change', 'naive Dockerfile, new commit, no .dockerignore'],
  [`${NAIVE}|.git/|true`]: ['10b-naive-dockerignore-after-git-change', 'naive Dockerfile, new commit, .git/ in .dockerignore'],
  [`${ORDERED}|base|false`]: ['11b-base-after-upstream-update', 'base tag moved upstream, old base not cached locally'],
  [`${ORDERED}|base|true`]: ['11b-base-after-upstream-update', 'base tag moved upstream, old base not cached locally'],
}
import { BuildCacheLab, type BuildRecord, type Row } from '../sims/build-cache/BuildCacheLab'
import { build } from '../sims/build-cache/model'
import './unit.css'

const INITIAL: Row[] = [
  // cost = seconds recorded for this step (pip install took 3.0–3.3 s; every other step 0.0 s)
  { id: 'from', kind: 'FROM', text: 'FROM python:3.12-slim', cost: 0, sizeMB: 0, enabled: true },
  { id: 'wd', kind: 'WORKDIR', text: 'WORKDIR /app', cost: 0, sizeMB: 0, enabled: true },
  { id: 'req', kind: 'COPY', text: 'COPY requirements.txt .', copies: ['requirements.txt'], cost: 0, sizeMB: 0, enabled: false },
  { id: 'all', kind: 'COPY', text: 'COPY . .', copies: ['.'], cost: 0, sizeMB: 0, enabled: true },
  { id: 'pip', kind: 'RUN', text: 'RUN pip install -r requirements.txt', cost: 3.1, sizeMB: 0, enabled: true },
  { id: 'cmd', kind: 'CMD', text: 'CMD ["python", "app.py"]', cost: 0, sizeMB: 0, enabled: true },
]
const FILES = { 'app.py': 0, 'requirements.txt': 0, '.git/': 0 }
const NAIVE_REBUILT = new Set(['all', 'pip'])
// Keep only the step lines of a BuildKit log: '#7 [3/4] COPY . .', '#7 CACHED', '#7 DONE 0.0s'
const steps = (log: string) => log.split('\n').filter((l) => /^#\d+ (\[\d|CACHED|DONE)/.test(l)).join('\n')
const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

function run(rows: Row[], files: Record<string, number>, ignoreGit: boolean, cache: Set<string>, n: number, trigger: string, base = 0): BuildRecord {
  const steps = rows.filter((r) => r.enabled)
  const results = build({ steps, files, ignored: ignoreGit ? ['.git/'] : [], cache, base })
  const work = results.reduce((w, r) => w + (r.cached ? 0 : steps.find((x) => x.id === r.id)!.cost), 0)
  return { n, trigger, results, work }
}

// pip needs requirements.txt inside the image before it runs.
function problem(rows: Row[]) {
  const on = rows.filter((r) => r.enabled)
  const pip = on.findIndex((r) => r.id === 'pip')
  if (pip < 0) return null
  const hasReq = on.slice(0, pip).some((r) => r.id === 'req' || r.id === 'all')
  return hasReq ? null : 'This build would fail: requirements.txt is not in the image yet when pip runs.'
}

export default function BuildCacheUnit() {
  const [rows, setRows] = useState(INITIAL)
  const [files, setFiles] = useState(FILES)
  const [base, setBase] = useState(0)
  const [ignoreGit, setIgnoreGit] = useState(false)
  const [pending, setPending] = useState<string[]>([])
  const [cache, setCache] = useState(() => new Set(run(INITIAL, FILES, false, new Set(), 1, '').results.map((r) => r.key)))
  const [history, setHistory] = useState<BuildRecord[]>(() => [run(INITIAL, FILES, false, new Set(), 1, 'yesterday')])
  const [frame, setFrame] = useState(0)
  const [lens, setLens] = useState<LensId>('surface')
  const [prediction, setPrediction] = useState<Set<string> | null>(null)
  const [rung, setRung] = useState<Rung>(1)
  const [proved, prove] = useUnitProgress('docker/build-cache')
  const sections = useRef<Record<Rung, HTMLElement | null>>({ 1: null, 2: null, 3: null, 4: null })
  const last = history.length > 1 ? history[history.length - 1] : null


  useEffect(() => {
    if (!last || reduceMotion()) return
    const t = setInterval(() => setFrame((f) => (f >= last.results.length ? (clearInterval(t), f) : f + 1)), 320)
    return () => clearInterval(t)
  }, [last])

  // Keys 1–3 switch lenses, as everywhere on the platform.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.altKey || e.ctrlKey || e.metaKey) return
      const l = ({ '1': 'surface', '2': 'production', '3': 'internals' } as const)[e.key as '1' | '2' | '3']
      if (l) setLens(l)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  function doBuild(changes = pending, c = cache, label = '') {
    const next = { ...files }
    for (const f of changes) if (f in next) next[f as keyof typeof FILES]++
    const nextBase = changes.includes('base') ? base + 1 : base
    const rec = run(rows, next, ignoreGit, c, history.length + 1, [label, ...changes].filter(Boolean).join(', ') || 'no changes', nextBase)
    const order = rows.filter((r) => r.enabled).map((r) => r.id).join(',')
    const real = !label && changes.length === 1 ? RECORDINGS[`${order}|${changes[0]}|${ignoreGit}`] : undefined
    if (real) rec.recording = { title: real[1], text: steps(log(real[0])) }
    setFiles(next)
    setBase(nextBase)
    setFrame(reduceMotion() ? rec.results.length : 0)
    setPending([])
    setCache(new Set([...c, ...rec.results.map((r) => r.key)]))
    setHistory((h) => [...h, rec])
    const by = new Map(rec.results.map((r) => [r.id, r]))
    const on = rows.filter((r) => r.enabled).map((r) => r.id)
    if (changes.length === 1 && changes[0] === 'app.py' && by.get('pip')?.cached && by.get('all') && !by.get('all')!.cached
      && on.indexOf('req') > -1 && on.indexOf('req') < on.indexOf('pip') && on.indexOf('pip') < on.indexOf('all')) prove(2)
  }

  function commitPrediction(p: Set<string>) {
    setPrediction(p)
    doBuild(['app.py'])
  }

  const jump = (r: Rung) => {
    setRung(r)
    setLens(r === 3 ? 'production' : r === 4 ? 'internals' : 'surface')
    sections.current[r]?.scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth', block: 'start' })
  }
  const predictionRight = prediction && [...NAIVE_REBUILT].every((id) => prediction.has(id)) && prediction.size === NAIVE_REBUILT.size
  const warn = problem(rows)

  return (
    <div className="bench">
      <aside className="bench-rail">
        <RungRail current={rung} proved={proved} onJump={jump} />
      </aside>

      <article className="bench-story">
        <p className="eyebrow">Docker · Images &amp; builds</p>
        <h1>Why does every build reinstall everything?</h1>
        <div className="situation panel">
          <p>
            You own <b>Tally</b>, a small Python API. You fix a typo in <code>app.py</code>, push, and CI builds the Docker
            image again. The log shows <code>pip install</code> downloading and installing every dependency again, for a
            one-line change. For Tally's two packages that costs about 3 seconds (recorded); every dependency you add makes
            it longer, and it happens on every change, for every developer.
          </p>
        </div>

        <section ref={(el) => { sections.current[1] = el }} className="rung" aria-labelledby="l1">
          <h2 id="l1"><span className="rung-tag">L1</span> Basics: images are built in layers</h2>
          <p>
            A <T id="dockerfile">Dockerfile</T>{' '}
            is a recipe. <code>docker build</code> follows it and produces an{' '}
            <T id="image">image</T>.
          </p>
          <p>
            Instructions that change files (<code>COPY</code>, <code>RUN</code>, <code>ADD</code>) each add a{' '}
            <T id="layer">layer</T>{' '}
            on top of the previous ones; others like <code>WORKDIR</code> and <code>CMD</code> mostly record settings.
            To save time, Docker keeps a{' '}
            <T id="build-cache">build cache</T>:
            if it can prove a step would produce exactly the same result as last time, it reuses the old layer.
          </p>
          <Predict
            question={<>Tally's Dockerfile is on the right. You edit only <code>app.py</code> and rebuild. Which steps run again?</>}
            options={INITIAL.filter((r) => r.enabled).map((r) => ({ id: r.id, label: <code>{r.text}</code> }))}
            committed={prediction}
            onCommit={commitPrediction}
          />
          {prediction && (
            <div className="reveal" role="status">
              <p>
                <b>{predictionRight ? 'You got it.' : 'Not what you expected?'}</b> You picked{' '}
                {prediction.size ? [...prediction].map((id) => INITIAL.find((r) => r.id === id)!.text).join(', ') : 'nothing'}.
                Docker rebuilt <code>COPY . .</code> and <code>RUN pip install</code>. <code>CMD</code> never runs during a
                build: it only records which command containers should start with.
              </p>
              <Recorded
                title="docker build after editing app.py (naive Dockerfile)"
                env="Docker 29.10.2 · BuildKit · linux/amd64 · 2026-12-18"
                text={steps(log('02-naive-after-app-edit'))}
              />
              <p>
                <code>COPY . .</code> copies the whole folder, including <code>app.py</code>, so its result changed. And because
                every layer sits on top of the one below, <b>once one step misses the cache, every later step that builds on it
                misses too</b>, even <code>pip install</code>, whose input (<code>requirements.txt</code>) never changed. (In a
                multi-stage build, stages that don't use the changed stage can still be cached.)
              </p>
            </div>
          )}
          {prediction && (
            <Check
              question="Why did RUN pip install run again?"
              onPass={() => prove(1)}
              options={[
                { id: 'a', label: 'pip always reinstalls everything', why: 'pip itself is not the reason. Docker decides whether to run the step at all.' },
                { id: 'b', label: 'The layer below it changed, so it could not reuse its cached layer', correct: true, why: 'Each step is cached on top of a specific parent layer. New parent, no cache.' },
                { id: 'c', label: 'Docker noticed newer package versions online', why: 'Docker never checks what a RUN command would download. It only compares the step itself and the layer below.' },
              ]}
            />
          )}
        </section>

        <section ref={(el) => { sections.current[2] = el }} className="rung" aria-labelledby="l2">
          <h2 id="l2"><span className="rung-tag">L2</span> Practitioner: order for the cache</h2>
          <p>
            Put the things that change <i>rarely</i> first and the things that change <i>often</i> last. Dependencies change
            rarely, your code changes all the time.
          </p>
          <p className="task">
            <b>Your task:</b> change Tally's Dockerfile so that editing <code>app.py</code> no longer reinstalls dependencies.
            Then edit <code>app.py</code> and build. {proved.has(2) && <b className="done">Done: pip install stayed cached.</b>}
          </p>
          <details>
            <summary>Hint</summary>
            Copy only <code>requirements.txt</code> first, install, and only then copy the rest of the code.
          </details>
          <p>Then try each kind of change in the lab, predicting before you build. Each has a real recording to compare with:</p>
          <ul>
            <li><b>Dependency change:</b> edit <code>requirements.txt</code> with your fixed Dockerfile. What must rebuild?</li>
            <li><b>Base image change:</b> the <code>python:3.12-slim</code> tag is moved to a patched image upstream. You did not pass <code>--pull</code>. Does Docker notice?</li>
          </ul>
          <p>
            Two more everyday traps:
          </p>
          <ul>
            <li>
              The <T id="build-context">build context</T>{' '}
              includes everything in the folder, including <code>.git/</code>. Every commit changes <code>.git/</code>, which
              changes <code>COPY . .</code>. A <code>.dockerignore</code> file excludes such paths. Try “New commit” with it off and on.
            </li>
            <li>
              <code>RUN apt-get update</code> on its own line is cached by its <i>text</i>. Months later it still uses the old
              package index. Combine update and install in one <code>RUN</code>.
            </li>
          </ul>
        </section>

        <section ref={(el) => { sections.current[3] = el }} className="rung" aria-labelledby="l3">
          <h2 id="l3"><span className="rung-tag">L3</span> Production: the cache you don't have</h2>
          <p>
            Switch to the <b>Production</b> lens. Each bar is how long a build spent on work it could not reuse, using the step
            times recorded for Tally. A good Dockerfile turns most code changes into near-zero bars.
          </p>
          <p>
            Also try <b>Base image updated upstream</b>. In the recording, the machine had no local copy of the tag (like a
            fresh CI runner), so BuildKit resolved the tag from the registry, got a new digest, and rebuilt every step after{' '}
            <code>FROM</code>. Your cache was fine; the base under it moved. Good for picking up security fixes, and also why
            builds can slow down or change "by themselves". Pin a digest (<code>FROM python:3.12-slim@sha256:…</code>) when you
            need repeatable builds, and use <code>--pull</code> when you want to be sure you have the newest base. (A machine that
            still holds the old tag locally may keep using it without <code>--pull</code>; that case is not recorded here.)
          </p>
          <p>
            Now press <b>⚡ Fresh CI runner</b> and build. Many CI systems give every job a brand-new machine, so the local cache
            is empty and everything rebuilds, however good your Dockerfile is. Teams fix this by exporting BuildKit's cache
            (for example to a registry or the CI system's cache storage) and importing it on the next run. Which cache backends
            work depends on the builder setup: with Docker's default builder, several of them need the containerd image store,
            otherwise a separate <code>docker-container</code> builder.
          </p>
          <Check
            question="Locally, editing app.py now rebuilds in seconds. In CI it still reinstalls dependencies on every run. Most likely cause?"
            onPass={() => prove(3)}
            options={[
              { id: 'a', label: 'CI uses a different Dockerfile syntax', why: 'Same Dockerfile, same rules. The difference is what is in the cache.' },
              { id: 'b', label: 'Each CI job starts with an empty build cache', correct: true, why: 'No cache, nothing to reuse. Persist the cache between jobs.' },
              { id: 'c', label: 'pip is slower on CI machines', why: 'It might be, but the real question is why pip runs at all.' },
            ]}
          />
        </section>

        <section ref={(el) => { sections.current[4] = el }} className="rung" aria-labelledby="l4">
          <h2 id="l4"><span className="rung-tag">L4</span> Senior: what a cache key really is</h2>
          <p>
            Switch to <b>Under the hood</b>. Each step's key combines its <b>parent key</b>, the <b>instruction text</b> and, for{' '}
            <code>COPY</code>/<code>ADD</code>, a <b>checksum of the copied files' contents and metadata</b> such as permissions (modification times alone don't count).
            For <code>FROM</code> it is the digest the tag resolves to. That is why one changed byte in <code>app.py</code> changes the <code>COPY</code> key, and why every key above it
            changes too: they all include it.
          </p>
          <p>
            Layers are also why cleanup in a later step doesn't help. Deleting a file in a later layer only adds a marker
            that hides it; the bytes still ship inside the earlier layer. The structural fix is a{' '}
            <T id="multi-stage">multi-stage build</T>.
          </p>
          <Check
            question="A teammate adds RUN rm -rf /root/.cache/pip as the last step to shrink the image. What happens to the image size?"
            onPass={() => prove(4)}
            options={[
              { id: 'a', label: 'It shrinks by the size of the cache', why: 'The files are hidden, not removed. The earlier layer still contains them.' },
              { id: 'b', label: 'It stays about the same (or grows slightly)', correct: true, why: 'A new layer records the deletion; earlier layers are immutable. Clean up in the same RUN or use multi-stage.' },
            ]}
          />
          <details className="interview">
            <summary>Interview: “How does Docker decide whether to use the cache for a step?”</summary>
            <p>
              Strong answer: it walks the Dockerfile in order. For each step it looks for a cached layer built from the same
              parent layer with the same instruction. For <code>COPY</code>/<code>ADD</code> it also compares checksums of
              the files' contents and metadata (not mtime). For <code>RUN</code> it compares only the command string. A miss invalidates the later
              steps that build on it; independent stages of a multi-stage build can still hit the cache.
            </p>
            <p><i>Follow-up:</i> “So how do you force a fresh <code>apt-get update</code>?” Combine it with the install, pin versions, or build with <code>--no-cache</code>.</p>
          </details>
          <details className="interview">
            <summary>Interview: “Why doesn't rm in a later RUN shrink the image? How would you prove it?”</summary>
            <p>
              Layers are immutable diffs; a delete is recorded as a marker in a new layer. You can prove it with{' '}
              <code>docker history</code>, which shows per-layer sizes, or by inspecting the layer archives.
            </p>
          </details>
        </section>

        <p className="draft-note">
          Prototype · draft content, pending technical review against sources.
        </p>
      </article>

      <div className="bench-instrument">
        <BuildCacheLab
          rows={rows}
          pending={pending}
          ignoreGit={ignoreGit}
          last={last}
          history={history}
          frame={frame}
          lens={lens}
          locked={!prediction}
          warning={warn}
          onLens={setLens}
          onMove={(i, d) => setRows((rs) => { const n = [...rs]; [n[i], n[i + d]] = [n[i + d], n[i]]; return n })}
          onToggle={(i) => setRows((rs) => rs.map((r, j) => (j === i ? { ...r, enabled: !r.enabled } : r)))}
          onEdit={(f) => setPending((p) => (p.includes(f) ? p.filter((x) => x !== f) : [...p, f]))}
          onIgnoreGit={() => setIgnoreGit((v) => !v)}
          onBuild={() => doBuild()}
          onFreshRunner={() => doBuild(pending, new Set(), 'fresh runner')}
        />
      </div>
    </div>
  )
}
