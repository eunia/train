// TEMPORARY: a page for trying the timer on a phone. Open /timer-demo.
// Delete this folder (and its route in main.tsx) once workout cards start timers.
import { useState } from 'react'
import { TIMER_TYPE_NAMES, TIMER_TYPES, TimerScreen, type TimerConfig, type TimerType } from '../timer/index.ts'
import './TimerDemo.css'

interface Form {
  type: TimerType
  prep: number
  duration: number // amrap
  cap: number // for-time, 0 = none
  interval: number // emom
  work: number
  rest: number
  rounds: number
  tabataWork: number
  tabataRest: number
  tabataRounds: number
}

const DEFAULT_FORM: Form = {
  type: 'work-rest',
  prep: 10,
  duration: 12 * 60,
  cap: 15 * 60,
  interval: 60,
  work: 120,
  rest: 60,
  rounds: 5,
  tabataWork: 20,
  tabataRest: 10,
  tabataRounds: 8,
}

const STORAGE_KEY = 'timer-demo-form'

function loadForm(): Form {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved) return { ...DEFAULT_FORM, ...(JSON.parse(saved) as Partial<Form>) }
  } catch {
    // ignore
  }
  return DEFAULT_FORM
}

function toConfig(f: Form): TimerConfig {
  const prep = f.prep
  switch (f.type) {
    case 'amrap':
      return { type: 'amrap', duration: f.duration, prep }
    case 'for-time':
      return f.cap > 0 ? { type: 'for-time', cap: f.cap, prep } : { type: 'for-time', prep }
    case 'emom':
      return { type: 'emom', interval: f.interval, rounds: f.rounds, prep }
    case 'tabata':
      return { type: 'tabata', work: f.tabataWork, rest: f.tabataRest, rounds: f.tabataRounds, prep }
    case 'work-rest':
      return { type: 'work-rest', work: f.work, rest: f.rest, rounds: f.rounds, prep }
  }
}

function clampInt(raw: string, min: number, max: number): number {
  const n = Math.floor(Number(raw))
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : min
}

function TimeField({ label, value, onChange, allowZero = false, hint }: {
  label: string
  value: number
  onChange: (seconds: number) => void
  allowZero?: boolean
  hint?: string
}) {
  const min = Math.floor(value / 60)
  const sec = value % 60
  const set = (m: number, s: number) => {
    const total = m * 60 + s
    onChange(allowZero ? total : Math.max(1, total))
  }
  return (
    <div className="demo-field">
      <span className="demo-label">
        {label}
        {hint && <small> {hint}</small>}
      </span>
      <div className="demo-time">
        <input
          type="number"
          inputMode="numeric"
          min={0}
          max={180}
          value={min}
          aria-label={`${label} minutes`}
          onChange={(e) => set(clampInt(e.target.value, 0, 180), sec)}
        />
        <span>min</span>
        <input
          type="number"
          inputMode="numeric"
          min={0}
          max={59}
          step={5}
          value={sec}
          aria-label={`${label} seconds`}
          onChange={(e) => set(min, clampInt(e.target.value, 0, 59))}
        />
        <span>sec</span>
      </div>
    </div>
  )
}

function CountField({ label, value, onChange }: { label: string; value: number; onChange: (n: number) => void }) {
  return (
    <div className="demo-field">
      <span className="demo-label">{label}</span>
      <div className="demo-stepper">
        <button type="button" onClick={() => onChange(Math.max(1, value - 1))} aria-label={`Fewer ${label}`}>
          −
        </button>
        <input
          type="number"
          inputMode="numeric"
          min={1}
          max={99}
          value={value}
          aria-label={label}
          onChange={(e) => onChange(clampInt(e.target.value, 1, 99))}
        />
        <button type="button" onClick={() => onChange(Math.min(99, value + 1))} aria-label={`More ${label}`}>
          +
        </button>
      </div>
    </div>
  )
}

export default function TimerDemo() {
  const [form, setForm] = useState<Form>(loadForm)
  const [running, setRunning] = useState<TimerConfig | null>(null)

  const update = (patch: Partial<Form>) => {
    setForm((f) => {
      const next = { ...f, ...patch }
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
      } catch {
        // ignore
      }
      return next
    })
  }

  if (running) return <TimerScreen config={running} onExit={() => setRunning(null)} />

  const config = toConfig(form)

  return (
    <main className="demo">
      <h1>Timer demo</h1>

      <div className="demo-types" role="radiogroup" aria-label="Timer type">
        {TIMER_TYPES.map((t) => (
          <button
            key={t}
            type="button"
            role="radio"
            aria-checked={form.type === t}
            className="demo-type"
            onClick={() => update({ type: t })}
          >
            {TIMER_TYPE_NAMES[t]}
          </button>
        ))}
      </div>

      <section className="demo-fields">
        {form.type === 'amrap' && (
          <TimeField label="Duration" value={form.duration} onChange={(duration) => update({ duration })} />
        )}
        {form.type === 'for-time' && (
          <TimeField label="Time cap" hint="(0 = none)" allowZero value={form.cap} onChange={(cap) => update({ cap })} />
        )}
        {form.type === 'emom' && (
          <>
            <TimeField label="Every" value={form.interval} onChange={(interval) => update({ interval })} />
            <CountField label="Rounds" value={form.rounds} onChange={(rounds) => update({ rounds })} />
          </>
        )}
        {form.type === 'tabata' && (
          <>
            <TimeField label="Work" value={form.tabataWork} onChange={(tabataWork) => update({ tabataWork })} />
            <TimeField label="Rest" allowZero value={form.tabataRest} onChange={(tabataRest) => update({ tabataRest })} />
            <CountField label="Rounds" value={form.tabataRounds} onChange={(tabataRounds) => update({ tabataRounds })} />
          </>
        )}
        {form.type === 'work-rest' && (
          <>
            <TimeField label="Work" value={form.work} onChange={(work) => update({ work })} />
            <TimeField label="Rest" allowZero value={form.rest} onChange={(rest) => update({ rest })} />
            <CountField label="Rounds" value={form.rounds} onChange={(rounds) => update({ rounds })} />
          </>
        )}
        <TimeField label="Get ready" hint="(0 = skip)" allowZero value={form.prep} onChange={(prep) => update({ prep })} />
      </section>

      <button type="button" className="demo-go" onClick={() => setRunning(config)}>
        Open timer
      </button>

      <pre className="demo-config">{JSON.stringify(config, null, 2)}</pre>
      <p className="demo-note">Turn off silent mode to hear the beeps.</p>
    </main>
  )
}
