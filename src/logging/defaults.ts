import { isHeader } from './exercise'
import type { OptionalField } from './types'

const MAX_DEFAULT_ROWS = 12

/**
 * How many set rows to start with, when the trainer's text makes it clear:
 * "(4 sets)" -> 4, "3 Rounds" -> 3, "1-2 Rounds" -> 2,
 * "Every 2:00 X 8:00" -> 4. Otherwise 1.
 */
export function defaultSetCount(text: string): number {
  const clamp = (n: number) => Math.min(Math.max(n, 1), MAX_DEFAULT_ROWS)
  const sets = /\((\d+)\s*sets?\)|\b(\d+)\s*sets?\b/i.exec(text)
  if (sets) return clamp(Number(sets[1] ?? sets[2]))
  const rounds = /\b(?:(\d+)\s*-\s*)?(\d+)\s*rounds?\b/i.exec(text)
  if (rounds) return clamp(Number(rounds[2]))
  const every = /every\s+(\d+):(\d{2})\s*x\s*(\d+):(\d{2})/i.exec(text)
  if (every) {
    const interval = Number(every[1]) * 60 + Number(every[2])
    const total = Number(every[3]) * 60 + Number(every[4])
    if (interval > 0 && total % interval === 0) return clamp(total / interval)
  }
  return 1
}

/** Optional fields that obviously apply: AMRAP -> rounds, "for time" -> time. */
export function defaultFields(text: string): OptionalField[] {
  const fields: OptionalField[] = []
  if (/\bamrap/i.test(text)) fields.push('rounds')
  if (/\bfor time\b/i.test(text)) fields.push('time')
  return fields
}

/**
 * Planned reps for the block's main exercise: the count at the start of the
 * first exercise line ("6 Dual DB RDLs" -> 6, "Min 1: 5 DB Bench" -> 5,
 * "8-10 Rows" -> 8). Not for distances, calories or times ("300m Row", ":30 Plank").
 */
export function plannedReps(text: string): number | undefined {
  for (const raw of text.split('\n')) {
    const line = raw.trim()
    if (!line || isHeader(line)) continue
    const m = /^\+?\s*(?:min\s*\d+\s*:\s*)?(\d+)(?:\s*-\s*\d+)?(?![\d:.])(?!\s*(?:m|cal|cals|sec|secs|s|min|mins)\b)\s+(?:x\s+)?[a-z]/i.exec(line)
    if (m) return Number(m[1])
  }
  return undefined
}
