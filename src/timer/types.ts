// Timer configuration: the small, serialisable object a workout card (or
// anything else) passes to start a timer. All times are in seconds.
//
//   { type: 'work-rest', work: 120, rest: 60, rounds: 5 }
//   { type: 'countdown', duration: 30 }
//   { type: 'amrap', duration: 720 }
//   { type: 'for-time', cap: 900 }
//   { type: 'emom', rounds: 10 }            // interval defaults to 60
//   { type: 'tabata' }                      // 20s on / 10s off x 8

interface CommonOptions {
  /** Get-ready countdown before the first round. Default 10; 0 skips it. */
  prep?: number
  /** Optional title shown on the timer screen (e.g. the card's name). */
  label?: string
}

/** A plain countdown, e.g. a 0:30 hold. */
export interface CountdownConfig extends CommonOptions {
  type: 'countdown'
  duration: number
}

/** Count down a single block of time: as many rounds as possible. */
export interface AmrapConfig extends CommonOptions {
  type: 'amrap'
  duration: number
}

/** Count up until the user taps Finish, or until the optional time cap. */
export interface ForTimeConfig extends CommonOptions {
  type: 'for-time'
  cap?: number
}

/** A new round starts every `interval` seconds (default 60). */
export interface EmomConfig extends CommonOptions {
  type: 'emom'
  rounds: number
  interval?: number
}

/** Work/rest intervals with Tabata defaults: 20s work, 10s rest, 8 rounds. */
export interface TabataConfig extends CommonOptions {
  type: 'tabata'
  work?: number
  rest?: number
  rounds?: number
}

/** Generic work/rest intervals. No rest is added after the last round. */
export interface WorkRestConfig extends CommonOptions {
  type: 'work-rest'
  work: number
  rest: number
  rounds: number
}

export type TimerConfig = CountdownConfig | AmrapConfig | ForTimeConfig | EmomConfig | TabataConfig | WorkRestConfig

export type TimerType = TimerConfig['type']

export const TIMER_TYPES: readonly TimerType[] = ['countdown', 'amrap', 'for-time', 'emom', 'tabata', 'work-rest']

export const TIMER_TYPE_NAMES: Record<TimerType, string> = {
  countdown: 'Countdown',
  amrap: 'AMRAP',
  'for-time': 'Stopwatch',
  emom: 'EMOM',
  tabata: 'Tabata',
  'work-rest': 'Work / Rest',
}

export type Phase = 'prep' | 'work' | 'rest'

/** One continuous stretch of the timer, e.g. "round 3 rest, 60s". */
export interface Segment {
  phase: Phase
  /** Seconds. Infinity for an open-ended count-up (For Time with no cap). */
  duration: number
  /** 1-based round number; 0 for the get-ready countdown. */
  round: number
  /** Show elapsed time counting up instead of time remaining. */
  countUp: boolean
}

export interface TimerPlan {
  config: TimerConfig
  segments: Segment[]
  /** Number of rounds; 0 when rounds don't apply (AMRAP, For Time). */
  totalRounds: number
  /** Seconds including prep. Infinity when open-ended. */
  totalDuration: number
  /** Seconds the prep segment takes (0 when there is none). */
  prepDuration: number
}

export type TimerStatus = 'idle' | 'running' | 'paused' | 'done'

export interface TimerSnapshot {
  status: TimerStatus
  index: number
  segment: Segment
  next: Segment | undefined
  /** Milliseconds into the current segment. */
  segmentElapsed: number
  /** Milliseconds left in the current segment (Infinity if open-ended). */
  segmentRemaining: number
  /** Milliseconds since the start, including prep. */
  elapsed: number
  /** Milliseconds since the workout itself started (prep excluded). */
  workoutElapsed: number
}

export type TimerEvent =
  | { type: 'start'; segment: Segment; index: number }
  | { type: 'countdown'; secondsLeft: number }
  | { type: 'done' }
