import { buildPlan } from './plan.ts'
import type { TimerConfig, TimerEvent, TimerPlan, TimerSnapshot, TimerStatus } from './types.ts'

/** Beep 3-2-1 before the end of segments at least this long (seconds). */
const COUNTDOWN_FROM = 3
const COUNTDOWN_MIN_SEGMENT = 5
/**
 * If more than this many ms passed between two ticks (the phone was locked
 * or the tab was in the background) don't play a burst of stale beeps.
 */
const STALE_TICK_MS = 1500

/**
 * Framework-free timer. Time is derived from the clock on every read rather
 * than counted in ticks, so it stays correct when the page is throttled or
 * suspended. Call `tick()` as often as you like (e.g. every animation frame)
 * to get the current snapshot plus any cue events since the previous tick.
 */
export class TimerEngine {
  readonly plan: TimerPlan
  private readonly now: () => number
  /** Start offset of every segment, in ms. */
  private readonly starts: number[]
  private readonly totalMs: number

  private status: TimerStatus = 'idle'
  /** Elapsed ms banked before the current run (or the whole elapsed time when not running). */
  private banked = 0
  private runningSince: number | null = null

  // Event bookkeeping for tick().
  private lastIndex = -1
  private lastSecondsLeft = Infinity
  private lastTickAt = -Infinity
  private doneAnnounced = false

  constructor(config: TimerConfig, now: () => number = Date.now) {
    this.plan = buildPlan(config)
    this.now = now
    let t = 0
    this.starts = this.plan.segments.map((s) => {
      const start = t
      t += s.duration * 1000
      return start
    })
    this.totalMs = t
  }

  get isRunning(): boolean {
    return this.status === 'running'
  }

  start(): void {
    if (this.status !== 'idle') return
    this.status = 'running'
    this.banked = 0
    this.runningSince = this.now()
    this.lastTickAt = this.runningSince
  }

  pause(): void {
    if (this.status !== 'running') return
    this.banked = this.rawElapsed()
    this.runningSince = null
    this.status = 'paused'
    this.settle()
  }

  resume(): void {
    if (this.status !== 'paused') return
    this.runningSince = this.now()
    this.lastTickAt = this.runningSince
    this.status = 'running'
  }

  /** Back to the very beginning, not started. */
  reset(): void {
    this.status = 'idle'
    this.banked = 0
    this.runningSince = null
    this.lastIndex = -1
    this.lastSecondsLeft = Infinity
    this.lastTickAt = -Infinity
    this.doneAnnounced = false
  }

  /** Jump to the start of the next segment; on the last one, finish. */
  skip(): void {
    if (this.status === 'idle' || this.status === 'done') return
    const index = this.indexAt(this.rawElapsed())
    if (index + 1 >= this.starts.length) {
      this.finish()
      return
    }
    this.banked = this.starts[index + 1]
    if (this.runningSince !== null) this.runningSince = this.now()
  }

  /** Stop now and keep the time (e.g. "Finish" on a For Time workout). */
  finish(): void {
    if (this.status === 'idle' || this.status === 'done') return
    this.banked = Math.min(this.rawElapsed(), this.totalMs)
    this.runningSince = null
    this.status = 'done'
  }

  snapshot(): TimerSnapshot {
    this.settle()
    const elapsed = Math.min(this.rawElapsed(), this.totalMs)
    const index = this.indexAt(elapsed)
    const segment = this.plan.segments[index]
    const segmentElapsed = elapsed - this.starts[index]
    return {
      status: this.status,
      index,
      segment,
      next: this.plan.segments[index + 1],
      segmentElapsed,
      segmentRemaining: segment.duration * 1000 - segmentElapsed,
      elapsed,
      workoutElapsed: Math.max(0, elapsed - this.plan.prepDuration * 1000),
    }
  }

  /** Current snapshot plus the cue events (beeps) that are due since the last tick. */
  tick(): { snapshot: TimerSnapshot; events: TimerEvent[] } {
    const snapshot = this.snapshot()
    const events: TimerEvent[] = []
    const at = this.now()
    const fresh = at - this.lastTickAt <= STALE_TICK_MS
    this.lastTickAt = at

    if (snapshot.status === 'idle') return { snapshot, events }

    if (snapshot.status === 'done') {
      if (!this.doneAnnounced) {
        this.doneAnnounced = true
        events.push({ type: 'done' })
      }
      return { snapshot, events }
    }

    if (snapshot.index !== this.lastIndex) {
      this.lastIndex = snapshot.index
      this.lastSecondsLeft = Infinity
      events.push({ type: 'start', segment: snapshot.segment, index: snapshot.index })
    }

    const { segment } = snapshot
    if (Number.isFinite(segment.duration)) {
      const secondsLeft = Math.ceil(snapshot.segmentRemaining / 1000)
      if (
        snapshot.status === 'running' &&
        fresh &&
        segment.duration >= COUNTDOWN_MIN_SEGMENT &&
        secondsLeft >= 1 &&
        secondsLeft <= COUNTDOWN_FROM &&
        secondsLeft < this.lastSecondsLeft
      ) {
        events.push({ type: 'countdown', secondsLeft })
      }
      this.lastSecondsLeft = secondsLeft
    }

    return { snapshot, events }
  }

  private rawElapsed(): number {
    return this.banked + (this.runningSince === null ? 0 : this.now() - this.runningSince)
  }

  /** Mark the timer done once the clock has run past the last segment. */
  private settle(): void {
    if (this.status === 'running' && this.rawElapsed() >= this.totalMs) {
      this.banked = this.totalMs
      this.runningSince = null
      this.status = 'done'
    }
  }

  private indexAt(elapsed: number): number {
    let i = this.starts.length - 1
    while (i > 0 && this.starts[i] > elapsed) i--
    return i
  }
}
