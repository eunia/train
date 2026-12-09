import { formatClock } from '../timer/format'
import { stepFor } from './defaults'

interface TimeStepperProps {
  label: string
  value: number
  onChange: (seconds: number) => void
  presets: number[]
  /** Smallest value; 0 allowed for rest. */
  min?: number
}

/** mm:ss with − / + and one-tap presets. No typing. */
export function TimeStepper({ label, value, onChange, presets, min = 5 }: TimeStepperProps) {
  const down = () => onChange(Math.max(min, value - stepFor(Math.max(value - 1, 0))))
  const up = () => onChange(Math.min(5999, value + stepFor(value)))
  return (
    <div className="tstep">
      <span className="tstep-label">{label}</span>
      <div className="tstep-row">
        <button type="button" className="tstep-btn" onClick={down} disabled={value <= min} aria-label={`${label} shorter`}>
          −
        </button>
        <output className="tstep-value" aria-live="polite" aria-label={label}>
          {formatClock(value)}
        </output>
        <button type="button" className="tstep-btn" onClick={up} aria-label={`${label} longer`}>
          +
        </button>
      </div>
      <div className="tstep-presets" role="group" aria-label={`${label} presets`}>
        {presets.map((p) => (
          <button key={p} type="button" className={`chip${p === value ? ' is-on' : ''}`} aria-pressed={p === value} onClick={() => onChange(p)}>
            {formatClock(p)}
          </button>
        ))}
      </div>
    </div>
  )
}

interface CountStepperProps {
  label: string
  value: number
  onChange: (n: number) => void
  /** Shown instead of the bare number, e.g. "8:00". */
  display?: string
  /** Small line under the value, e.g. "4 rounds". */
  sub?: string
}

export function CountStepper({ label, value, onChange, display, sub }: CountStepperProps) {
  return (
    <div className="tstep">
      <span className="tstep-label">{label}</span>
      <div className="tstep-row">
        <button type="button" className="tstep-btn" onClick={() => onChange(Math.max(1, value - 1))} disabled={value <= 1} aria-label={`${label} fewer`}>
          −
        </button>
        <output className="tstep-value" aria-live="polite" aria-label={label}>
          {display ?? value}
          {sub && <span className="tstep-sub">{sub}</span>}
        </output>
        <button type="button" className="tstep-btn" onClick={() => onChange(Math.min(99, value + 1))} aria-label={`${label} more`}>
          +
        </button>
      </div>
    </div>
  )
}
