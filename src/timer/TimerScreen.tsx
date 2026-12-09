import { useEffect, useRef, useState } from 'react'
import { formatClock, formatDuration } from './format.ts'
import type { Segment, TimerConfig, TimerSnapshot } from './types.ts'
import { TIMER_TYPE_NAMES } from './types.ts'
import { useTimer } from './useTimer.ts'
import './TimerScreen.css'

/** What a finished timer reports back (e.g. to prefill a workout log). */
export interface TimerResult {
  config: TimerConfig
  /** Seconds from the end of the get-ready countdown to the finish. */
  workoutSeconds: number
  /** AMRAP only: rounds counted with the "+1 Round" button. */
  rounds?: number
}

export interface TimerScreenProps {
  config: TimerConfig
  /** Called when the user leaves: ✕ (gives up), or "Back" on the Done screen. */
  onExit?: () => void
  /** Called once, as soon as the timer ends (or Finish / End is tapped), with
   *  the result. The Done screen stays up until the user taps Back. */
  onDone?: (result: TimerResult) => void
  /** Text of the Done screen's way out. */
  exitLabel?: string
  /** Start immediately instead of showing the Start button. Call
   *  unlockAudio() in the tap that opens the screen so beeps work on iPhone. */
  autoStart?: boolean
}

function phaseLabel(config: TimerConfig, segment: Segment): string {
  if (segment.phase === 'prep') return 'Get ready'
  if (segment.phase === 'rest') return 'Rest'
  if (config.type === 'amrap' || config.type === 'for-time') return TIMER_TYPE_NAMES[config.type]
  if (config.type === 'emom' || config.type === 'countdown') return 'Go'
  return 'Work'
}

/** Same colours as TimerScreen.css's --phase-bg. */
const PHASE_COLORS = { prep: '#2a1f05', work: '#052e16', rest: '#0a1d3a', paused: '#18181b', done: '#0b0d10' } as const
let savedTheme: { meta: string | null; bg: string } | undefined

/** Set the theme-color and page background to `color`, or restore them (null). */
function paintScreen(color: string | null): void {
  const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
  savedTheme ??= { meta: meta?.content ?? null, bg: document.documentElement.style.backgroundColor }
  const next = color ?? savedTheme
  if (typeof next === 'string') {
    meta?.setAttribute('content', next)
    document.documentElement.style.backgroundColor = next
    document.body.style.backgroundColor = next
  } else {
    if (meta && next.meta) meta.setAttribute('content', next.meta)
    document.documentElement.style.backgroundColor = next.bg
    document.body.style.backgroundColor = ''
    savedTheme = undefined
  }
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

function clockSeconds(s: TimerSnapshot): number {
  return s.segment.countUp ? Math.floor(s.segmentElapsed / 1000) : Math.ceil(s.segmentRemaining / 1000)
}

function nextText(s: TimerSnapshot, totalRounds: number): string | null {
  const { next, segment } = s
  if (!next) return segment.phase === 'prep' || totalRounds < 2 ? null : 'Last round'
  const name = next.phase === 'rest' ? 'Rest' : next.round > 0 && totalRounds > 0 ? `Round ${next.round}` : 'Start'
  return `Next: ${name} · ${formatDuration(next.duration)}`
}

function summary(config: TimerConfig, totalRounds: number, totalDuration: number, prep: number): string {
  const parts: string[] = []
  switch (config.type) {
    case 'countdown':
    case 'amrap':
      parts.push(formatDuration(config.duration))
      break
    case 'for-time':
      parts.push(config.cap ? `${formatDuration(config.cap)} cap` : 'No time cap')
      break
    case 'emom':
      parts.push(`${totalRounds} × ${formatDuration(config.interval ?? 60)}`)
      break
    default:
      parts.push(`${totalRounds} rounds`)
  }
  if (Number.isFinite(totalDuration) && config.type !== 'amrap' && config.type !== 'countdown' && config.type !== 'for-time') parts.push(`${formatClock(totalDuration - prep)} total`)
  return parts.join(' · ')
}

export default function TimerScreen({ config, onExit, onDone, autoStart = false, exitLabel = 'Back' }: TimerScreenProps) {
  const timer = useTimer(config, { autoStart })
  const { snapshot: s, engine } = timer
  const { totalRounds, totalDuration, prepDuration } = engine.plan

  // AMRAP round counter, tapped by the user.
  const [rounds, setRounds] = useState(0)
  const isAmrap = config.type === 'amrap'

  const isDone = s.status === 'done'
  const result: TimerResult = { config, workoutSeconds: Math.floor(s.workoutElapsed / 1000), rounds: isAmrap ? rounds : undefined }
  // Latest callback and result, to report once when the timer ends.
  const latest = useRef({ onDone, result })
  useEffect(() => {
    latest.current = { onDone, result }
  })
  useEffect(() => {
    if (isDone) latest.current.onDone?.(latest.current.result)
  }, [isDone])

  // Paint the browser/status-bar area in the phase colour too, so the colour fills the whole screen.
  const phaseColor = PHASE_COLORS[s.status === 'paused' ? 'paused' : s.status === 'done' || s.status === 'idle' ? 'done' : s.segment.phase]
  useEffect(() => paintScreen(phaseColor), [phaseColor])
  useEffect(() => () => paintScreen(null), [])

  const exit = () => {
    if ((s.status === 'running' || s.status === 'paused') && !window.confirm('End this timer?')) return
    onExit?.()
  }

  const restart = () => {
    setRounds(0)
    timer.reset()
    timer.start()
  }

  const seconds = clockSeconds(s)
  const clock = formatClock(seconds)
  const segProgress = Number.isFinite(s.segment.duration) ? s.segmentElapsed / (s.segment.duration * 1000) : 0
  const isForTime = config.type === 'for-time'
  const phase = s.status === 'idle' ? 'idle' : s.status === 'done' ? 'done' : s.segment.phase
  const warn = s.status === 'running' && !s.segment.countUp && seconds <= 3 && s.segment.duration >= 5
  const title = config.label || TIMER_TYPE_NAMES[config.type]
  const countingRounds = isAmrap && s.segment.phase === 'work'

  return (
    <div className="timer" data-phase={phase} data-paused={s.status === 'paused' || undefined}>
      <header className="timer-top">
        <button type="button" className="timer-icon-btn" onClick={exit} aria-label="Close timer">
          ✕
        </button>
        <div className="timer-title">{title}</div>
        <div aria-hidden="true" />
      </header>

      {s.status === 'done' ? (
        <main className="timer-main">
          <div className="timer-phase">Done</div>
          <div className="timer-clock" data-len={formatClock(s.workoutElapsed / 1000).length}>
            {formatClock(s.workoutElapsed / 1000)}
          </div>
          <div className="timer-sub">
            {isAmrap ? plural(rounds, 'round') : totalRounds > 0 ? plural(totalRounds, 'round') : 'Total time'}
          </div>
        </main>
      ) : (
        <main className="timer-main">
          <div className="timer-phase">{s.status === 'idle' ? 'Ready' : phaseLabel(config, s.segment)}</div>
          {totalRounds > 0 && s.segment.phase !== 'prep' && s.status !== 'idle' && (
            <div className="timer-round">
              Round <strong>{s.segment.round}</strong> / {totalRounds}
            </div>
          )}
          <div
            className="timer-clock"
            data-len={clock.length}
            data-warn={warn || undefined}
            role="timer"
            aria-live="off"
          >
            {s.status === 'idle' && s.segment.phase === 'prep'
              ? formatClock(s.next?.countUp ? 0 : (s.next?.duration ?? 0))
              : clock}
          </div>
          <div className="timer-sub">
            {s.status === 'idle'
              ? summary(config, totalRounds, totalDuration, prepDuration)
              : s.status === 'paused'
                ? 'Paused'
                : countingRounds
                  ? (
                      <>
                        {plural(rounds, 'round')}
                        {rounds > 0 && (
                          <button type="button" className="timer-undo" onClick={() => setRounds((r) => Math.max(0, r - 1))} aria-label="Remove a round">
                            −1
                          </button>
                        )}
                      </>
                    )
                  : s.segment.phase === 'prep'
                    ? null
                    : isForTime && Number.isFinite(s.segment.duration) && s.segment.phase === 'work'
                  ? `Cap ${formatClock(s.segment.duration)}`
                  : nextText(s, totalRounds)}
          </div>
          <div className="timer-bar" aria-hidden="true">
            <div className="timer-bar-fill" style={{ transform: `scaleX(${s.status === 'idle' ? 0 : segProgress})` }} />
          </div>
        </main>
      )}

      <footer className="timer-controls">
        {s.status === 'idle' && (
          <button type="button" className="timer-btn timer-btn-primary" onClick={timer.start}>
            Start
          </button>
        )}
        {s.status === 'running' && countingRounds && (
          <>
            <button type="button" className="timer-btn" onClick={timer.pause}>
              Pause
            </button>
            <button type="button" className="timer-btn timer-btn-primary" onClick={() => setRounds((r) => r + 1)}>
              +1 Round
            </button>
          </>
        )}
        {s.status === 'running' && !countingRounds && (
          <>
            <button type="button" className="timer-btn timer-btn-primary" onClick={timer.pause}>
              Pause
            </button>
            {!s.next ? (
              <button type="button" className="timer-btn" onClick={timer.finish}>
                Finish
              </button>
            ) : (
              <button type="button" className="timer-btn" onClick={timer.skip}>
                Skip
              </button>
            )}
          </>
        )}
        {s.status === 'paused' && (
          <>
            <button type="button" className="timer-btn timer-btn-primary" onClick={timer.resume}>
              Resume
            </button>
            <button type="button" className="timer-btn" onClick={restart}>
              Restart
            </button>
            <button type="button" className="timer-btn" onClick={timer.finish}>
              End
            </button>
          </>
        )}
        {s.status === 'done' && (
          <>
            {onExit && (
              <button type="button" className="timer-btn timer-btn-primary" onClick={onExit}>
                {exitLabel}
              </button>
            )}
            <button type="button" className="timer-btn" onClick={restart}>
              Again
            </button>
          </>
        )}
      </footer>
    </div>
  )
}
