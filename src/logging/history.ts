/**
 * "Last time": the most recent earlier result for the same exercise.
 *
 * History comes from two places:
 *  1. Logs made in the app (these win for the block they belong to).
 *  2. The imported sheet: Client Notes (plus any extra rows under them),
 *     or, when a block has no Client Notes, a Coach Notes cell that is
 *     clearly just numbers (results that landed in the wrong row).
 *
 * Matching is by exercise name, never by position. An exact match is the
 * same main exercise in the same kind of block. Failing that, the closest
 * earlier block by shared exercise words is returned, marked `similar`.
 */
import { allWeeks } from '../routine/select'
import type { Block, Day, Routine, Week } from '../routine/types'
import { exerciseLine, extractExercises, nameSimilarity, setSimilarity } from './exercise'
import { formatLogForSheet, logHasContent } from './format'
import type { BlockLog, BlockSnapshot } from './types'

export interface HistoryEntry {
  blockKey: string
  /** Week start of the block the result belongs to (for ordering). */
  weekStartDate: string
  /** Date to show: the logged date, or the week start for sheet notes. */
  date: string
  source: 'log' | 'sheet' | 'coach-notes'
  text: string
  block: BlockSnapshot
  /** The trainer's text for that block, when the routine still has it. */
  blockText?: string
}

export interface LastTime {
  entry: HistoryEntry
  /** Not an exact match: show as "similar: <matchName>". */
  similar: boolean
  matchName: string
  /** The matched exercise's line as written that time, e.g. "8 Dual DB RDLs". */
  line?: string
}

/** "8, 9  9, 11.5" yes; "6:41, 9lb db" or "50, 55, 3 6.5 dbs" no. */
export function isNumbersOnly(text: string): boolean {
  const t = text.trim()
  return /\d/.test(t) && /^[\d\s.,]+$/.test(t)
}

export function snapshotBlock(week: Week, day: Day, block: Block): BlockSnapshot {
  const exercises = extractExercises(block.content.text)
  return {
    weekKey: week.key,
    weekStartDate: week.startDate,
    month: week.month,
    weekNumber: week.number,
    dayName: day.name,
    kind: block.kind,
    label: block.label,
    exerciseKeys: exercises.map((e) => e.key),
    exerciseNames: exercises.map((e) => e.display),
  }
}

/** Every result we know about, from logs and the sheet. */
export function buildHistory(routine: Routine | undefined, logs: Iterable<BlockLog>): HistoryEntry[] {
  const entries: HistoryEntry[] = []
  const logged = new Set<string>()
  const textByKey = new Map<string, string>()
  if (routine) for (const w of allWeeks(routine)) for (const d of w.days) for (const b of d.blocks) textByKey.set(b.key, b.content.text)
  for (const log of logs) {
    if (!logHasContent(log)) continue
    logged.add(log.blockKey)
    entries.push({
      blockKey: log.blockKey,
      weekStartDate: log.block.weekStartDate ?? log.date,
      date: log.date,
      source: 'log',
      text: formatLogForSheet(log),
      block: log.block,
      blockText: textByKey.get(log.blockKey),
    })
  }
  if (!routine) return entries
  for (const week of allWeeks(routine)) {
    if (!week.startDate) continue
    for (const day of week.days) {
      for (const block of day.blocks) {
        if (logged.has(block.key)) continue
        const client = [block.clientNotes, ...block.extraNotes].filter((n) => n?.text).map((n) => n!.text)
        let text = client.join('\n')
        let source: HistoryEntry['source'] = 'sheet'
        if (!text && block.coachNotes && isNumbersOnly(block.coachNotes.text)) {
          text = block.coachNotes.text
          source = 'coach-notes'
        }
        if (!text) continue
        entries.push({
          blockKey: block.key,
          weekStartDate: week.startDate,
          date: week.startDate,
          source,
          text,
          block: snapshotBlock(week, day, block),
          blockText: block.content.text,
        })
      }
    }
  }
  return entries
}

const recentFirst = (a: HistoryEntry, b: HistoryEntry) =>
  b.weekStartDate.localeCompare(a.weekStartDate) || b.date.localeCompare(a.date)

/** Minimum score for a "similar" match; below this we show nothing. */
const SIMILAR_THRESHOLD = 0.3

export function findLastTime(current: BlockSnapshot & { blockKey: string }, history: HistoryEntry[]): LastTime | undefined {
  const main = current.exerciseKeys[0]
  // Warm-ups have no results worth comparing.
  if (!main || !current.weekStartDate || current.kind === 'prep') return undefined
  const earlier = history
    .filter((h) => h.blockKey !== current.blockKey && h.weekStartDate < current.weekStartDate!)
    .sort(recentFirst)

  const exact = earlier.find((h) => h.block.kind === current.kind && h.block.exerciseKeys[0] === main)
  if (exact) return { entry: exact, similar: false, matchName: exact.block.exerciseNames[0] ?? '', line: lineOf(exact, main) }

  let best: { h: HistoryEntry; score: number; name: string; key: string | undefined } | undefined
  for (const h of earlier) {
    // Best single-name match against any exercise in the earlier block.
    let nameScore = 0
    let name = h.block.exerciseNames[0] ?? ''
    let key = h.block.exerciseKeys[0]
    h.block.exerciseKeys.forEach((k, i) => {
      const s = nameSimilarity(main, k) * (i === 0 ? 1 : 0.85)
      if (s > nameScore) {
        nameScore = s
        name = h.block.exerciseNames[i]
        key = k
      }
    })
    const score =
      0.6 * nameScore + 0.3 * setSimilarity(current.exerciseKeys, h.block.exerciseKeys) + (h.block.kind === current.kind ? 0.1 : 0)
    if (score >= SIMILAR_THRESHOLD && (!best || score > best.score + 1e-9)) best = { h, score, name, key }
  }
  return best ? { entry: best.h, similar: true, matchName: best.name, line: lineOf(best.h, best.key) } : undefined
}

function lineOf(h: HistoryEntry, key: string | undefined): string | undefined {
  return h.blockText && key ? exerciseLine(h.blockText, key) : undefined
}
