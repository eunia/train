import { formatClock } from '../timer/format'
import type { SetupConfig, TimerDraft } from './types'

/** Short summary for buttons: "0:30", "Every 2:00 for 8:00", "AMRAP 12:00". */
export function describeConfig(c: SetupConfig): string {
  switch (c.type) {
    case 'countdown':
      return formatClock(c.duration)
    case 'amrap':
      return `AMRAP ${formatClock(c.duration)}`
    case 'emom': {
      const interval = c.interval ?? 60
      return `Every ${formatClock(interval)} for ${formatClock(interval * c.rounds)}`
    }
    case 'work-rest':
      return `${formatClock(c.work)} on / ${formatClock(c.rest)} off × ${c.rounds}`
    case 'for-time':
      return c.cap ? `Stopwatch · cap ${formatClock(c.cap)}` : 'Stopwatch'
  }
}

/** Title for the timer screen and Start button. */
export function draftTitle(d: TimerDraft): string {
  return d.label.trim() || describeConfig(d.config)
}
