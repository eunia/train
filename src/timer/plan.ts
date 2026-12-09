import type { Segment, TimerConfig, TimerPlan } from './types.ts'

export const DEFAULT_PREP = 10
export const DEFAULT_EMOM_INTERVAL = 60
export const TABATA_DEFAULTS = { work: 20, rest: 10, rounds: 8 } as const

function seconds(value: number | undefined, fallback: number, name: string, allowZero = false): number {
  const v = value ?? fallback
  if (!Number.isFinite(v) || v < 0 || (!allowZero && v === 0)) {
    throw new RangeError(`Timer ${name} must be a ${allowZero ? 'non-negative' : 'positive'} number of seconds, got ${value}`)
  }
  return v
}

function count(value: number | undefined, fallback: number, name: string): number {
  const v = value ?? fallback
  if (!Number.isInteger(v) || v < 1) throw new RangeError(`Timer ${name} must be a whole number >= 1, got ${value}`)
  return v
}

function intervals(work: number, rest: number, rounds: number): Segment[] {
  const out: Segment[] = []
  for (let round = 1; round <= rounds; round++) {
    out.push({ phase: 'work', duration: work, round, countUp: false })
    if (rest > 0 && round < rounds) out.push({ phase: 'rest', duration: rest, round, countUp: false })
  }
  return out
}

/** Turn a config into the ordered list of segments the engine runs through. */
export function buildPlan(config: TimerConfig): TimerPlan {
  let body: Segment[]
  let totalRounds = 0

  switch (config.type) {
    case 'countdown':
    case 'amrap':
      body = [{ phase: 'work', duration: seconds(config.duration, NaN, 'duration'), round: 1, countUp: false }]
      break
    case 'for-time': {
      const cap = config.cap === undefined || config.cap === 0 ? Infinity : seconds(config.cap, 0, 'cap')
      body = [{ phase: 'work', duration: cap, round: 1, countUp: true }]
      break
    }
    case 'emom': {
      totalRounds = count(config.rounds, NaN, 'rounds')
      body = intervals(seconds(config.interval, DEFAULT_EMOM_INTERVAL, 'interval'), 0, totalRounds)
      break
    }
    case 'tabata':
      totalRounds = count(config.rounds, TABATA_DEFAULTS.rounds, 'rounds')
      body = intervals(
        seconds(config.work, TABATA_DEFAULTS.work, 'work'),
        seconds(config.rest, TABATA_DEFAULTS.rest, 'rest', true),
        totalRounds,
      )
      break
    case 'work-rest':
      totalRounds = count(config.rounds, NaN, 'rounds')
      body = intervals(seconds(config.work, NaN, 'work'), seconds(config.rest, NaN, 'rest', true), totalRounds)
      break
    default: {
      const unknown: never = config
      throw new TypeError(`Unknown timer type: ${(unknown as { type: string }).type}`)
    }
  }

  const prepDuration = seconds(config.prep, DEFAULT_PREP, 'prep', true)
  const segments: Segment[] = prepDuration > 0
    ? [{ phase: 'prep', duration: prepDuration, round: 0, countUp: false }, ...body]
    : body

  return {
    config,
    segments,
    totalRounds,
    totalDuration: segments.reduce((sum, s) => sum + s.duration, 0),
    prepDuration,
  }
}
