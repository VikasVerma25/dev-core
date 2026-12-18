import { useId, useState } from 'react'
import './engine.css'

// Terminal colour codes (ESC[...m) are stripped; matching the ESC control character is the point.
// oxlint-disable-next-line no-control-regex
const ANSI = /\x1b\[[0-9;]*m/g

// Truthful terminal: real output from a recorded run, with where/when it was recorded.
// With `predict`, the output stays hidden until the learner writes down what they expect.
export function Recorded({ title, env, text, predict }: { title: string; env: string; text: string; predict?: string }) {
  const [guess, setGuess] = useState('')
  const [shown, setShown] = useState(!predict)
  const id = useId()
  return (
    <figure className="recorded">
      <figcaption>
        <span className="badge recorded">Recorded</span> {title}
        <small>{env}</small>
      </figcaption>
      {shown ? (
        <>
          {predict && guess && <p className="rec-guess">You predicted: {guess}</p>}
          <pre tabIndex={0}>{text.replace(ANSI, '')}</pre>
        </>
      ) : (
        <div className="rec-predict">
          <label htmlFor={id}><b>Predict first:</b> {predict}</label>
          <textarea id={id} rows={2} value={guess} onChange={(e) => setGuess(e.target.value)} placeholder="Your prediction…" />
          <button type="button" className="clay-btn primary" disabled={!guess.trim()} onClick={() => setShown(true)}>
            Show the real output
          </button>
        </div>
      )}
    </figure>
  )
}
