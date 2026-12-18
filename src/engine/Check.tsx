import { useId, useState, type ReactNode } from 'react'
import './engine.css'

// Single-answer rung check: shows why each answer is right or wrong, reports a pass once.
export function Check({
  question,
  options,
  onPass,
  onAnswer,
}: {
  question: ReactNode
  options: { id: string; label: ReactNode; correct?: boolean; why: ReactNode }[]
  onPass: () => void
  onAnswer?: () => void // any answer, e.g. to unlock an instrument after a prediction
}) {
  const [picked, setPicked] = useState<string | null>(null)
  const name = useId()
  const choice = options.find((o) => o.id === picked)
  return (
    <fieldset className="check">
      <legend>
        <span className="check-tag">Check</span> {question}
      </legend>
      {options.map((o) => (
        <label key={o.id} className="predict-opt" data-state={picked === o.id ? (o.correct ? 'right' : 'wrong') : undefined}>
          <input
            type="radio"
            name={name}
            checked={picked === o.id}
            onChange={() => {
              setPicked(o.id)
              onAnswer?.()
              if (o.correct) onPass()
            }}
          />
          {o.label}
        </label>
      ))}
      {choice && (
        <p className="check-why" data-ok={choice.correct || undefined} role="status">
          <b>{choice.correct ? 'Right. ' : 'Not quite. '}</b>
          {choice.why}
        </p>
      )}
    </fieldset>
  )
}
