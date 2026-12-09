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

/** How long the "Done" screen shows before onDone fires. */
const DONE_DELAY_MS = 1500

export interface TimerScreenProps {
  config: TimerConfig
  /** Called when the user closes the timer with ✕ (gives up). */
  onExit?: () => void
  /** Called shortly after the timer ends, or after Finish / End. The screen
   *  should then be closed. Without it the Done screen stays up. */
  onDone?: (result: TimerResult) => void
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

export default function TimerScreen({ config, onExit, onDone, autoStart = false }: TimerScreenProps) {
  const timer = useTimer(config, { autoStart })
  const { snapshot: s, engine } = timer
  const { totalRounds, totalDuration, prepDuration } = engine.plan

  // AMRAP round counter, tapped by the user.
  const [rounds, setRounds] = useState(0)
  const isAmrap = config.type === 'amrap'

  const isDone = s.status === 'done'
  const result: TimerResult = { config, workoutSeconds: Math.floor(s.workoutElapsed / 1000), rounds: isAmrap ? rounds : undefined }
  // Latest callback and result, for the delayed hand-back below.
  const latest = useRef({ onDone, result })
  useEffect(() => {
    latest.current = { onDone, result }
  })
  useEffect(() => {
    if (!isDone) return
    const t = window.setTimeout(() => latest.current.onDone?.(latest.current.result), DONE_DELAY_MS)
    return () => window.clearTimeout(t)
  }, [isDone])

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
        <div className="timer-total" aria-label="Total elapsed">
          {s.status !== 'idle' && formatClock(s.workoutElapsed / 1000)}
        </div>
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
        {s.status === 'done' && onDone && (
          <button type="button" className="timer-btn timer-btn-primary" onClick={() => onDone(result)}>
            Back to card
          </button>
        )}
        {s.status === 'done' && !onDone && (
          <>
            <button type="button" className="timer-btn timer-btn-primary" onClick={restart}>
              Again
            </button>
            {onExit && (
              <button type="button" className="timer-btn" onClick={onExit}>
                Close
              </button>
            )}
          </>
        )}
      </footer>
    </div>
  )
}
