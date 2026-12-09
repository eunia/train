import type { SetupConfig, SetupTimerType, TimerDraft } from './types'

/** Preset times for short fields (countdowns, intervals, work, rest). */
export const SHORT_PRESETS = [10, 20, 30, 60, 120, 180]
/** Preset times for whole-piece fields (AMRAP length, stopwatch cap). */
export const LONG_PRESETS = [300, 480, 600, 720, 900, 1200]

/** The main time of a config, used to carry a value over when switching type. */
function mainTime(c: SetupConfig): number | undefined {
  switch (c.type) {
    case 'countdown':
    case 'amrap':
      return c.duration
    case 'emom':
      return c.interval ?? 60
    case 'work-rest':
      return c.work
    case 'for-time':
      return c.cap
  }
}

export function configForType(type: SetupTimerType, from?: SetupConfig): SetupConfig {
  const t = from && mainTime(from)
  const short = t && t <= 300 ? t : undefined
  switch (type) {
    case 'countdown':
      return { type, duration: short ?? 30 }
    case 'amrap':
      return { type, duration: t && t >= 300 ? t : 600 }
    case 'emom':
      return { type, interval: short ?? 60, rounds: from?.type === 'work-rest' ? from.rounds : 5 }
    case 'work-rest':
      return { type, work: short ?? 60, rest: 30, rounds: from?.type === 'emom' ? from.rounds : 5 }
    case 'for-time':
      return { type }
  }
}

export const newDraft = (): TimerDraft => ({ label: '', config: configForType('countdown') })

/** Step for the − / + buttons: finer for short times. */
export function stepFor(seconds: number): number {
  if (seconds < 60) return 5
  if (seconds < 300) return 15
  if (seconds < 600) return 30
  return 60
}
