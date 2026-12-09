import type { BlockLog, OptionalField } from '../logging/types'
import type { TimerResult } from '../timer'
import { formatClock } from '../timer/format'

const withField = (fields: OptionalField[], f: OptionalField) => (fields.includes(f) ? fields : [...fields, f])

/**
 * How a finished timer fills in the block's log, if at all:
 * AMRAP rounds counted on the timer -> Rounds; stopwatch time -> Time.
 */
export function logChangeFor(result: TimerResult): { change: (l: BlockLog) => Partial<BlockLog>; message: string } | undefined {
  const { config } = result
  if (config.type === 'amrap' && result.rounds) {
    const rounds = String(result.rounds)
    return {
      change: (l) => ({ fields: withField(l.fields, 'rounds'), rounds, extraReps: '' }),
      message: `Logged ${rounds} round${result.rounds === 1 ? '' : 's'}`,
    }
  }
  if (config.type === 'for-time' && result.workoutSeconds > 0) {
    const time = formatClock(result.workoutSeconds)
    return { change: (l) => ({ fields: withField(l.fields, 'time'), time }), message: `Logged time ${time}` }
  }
  return undefined
}
