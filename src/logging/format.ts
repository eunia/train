import type { BlockLog, SetEntry } from './types'

/** Digits typed as "641" or "6:41" -> "6:41"; leaves anything else alone. */
export function normalizeTime(raw: string): string {
  const t = raw.trim()
  if (/^\d{1,4}$/.test(t)) {
    if (t.length <= 2) return `${Number(t)}:00`
    return `${Number(t.slice(0, -2))}:${t.slice(-2)}`
  }
  const m = /^(\d+):(\d{1,2})$/.exec(t)
  if (m) return `${Number(m[1])}:${m[2].padStart(2, '0')}`
  return t
}

const filled = (s: SetEntry) => s.weight.trim() !== '' || s.reps.trim() !== ''

function weightText(s: SetEntry): string {
  const w = s.weight.trim()
  return s.unit === 'kg' ? `${w}kg` : w
}

/**
 * Sets in the sheet's Client Notes style: weights by default
 * ("30, 35, 40, 40"); "weight x reps" when reps differ between sets;
 * reps alone when no weights were entered. Once any set has a weight,
 * sets without one (planned reps only, not done yet) are left out.
 */
export function formatSets(sets: SetEntry[]): string {
  const anyWeight = sets.some((s) => s.weight.trim())
  const done = sets.filter((s) => filled(s) && (!anyWeight || s.weight.trim()))
  if (!done.length) return ''
  const withWeight = done.filter((s) => s.weight.trim())
  if (!withWeight.length) return done.map((s) => s.reps.trim()).join(', ')
  const reps = new Set(done.map((s) => s.reps.trim()))
  const repsVary = reps.size > 1
  return done
    .map((s) => {
      if (!s.weight.trim()) return s.reps.trim() ? `x${s.reps.trim()}` : ''
      return repsVary && s.reps.trim() ? `${weightText(s)}x${s.reps.trim()}` : weightText(s)
    })
    .filter(Boolean)
    .join(', ')
}

/** One block's results for pasting into the sheet, e.g. "3+17, 9kg bells. Felt strong". */
export function formatLogForSheet(log: BlockLog): string {
  const parts: string[] = []
  const sets = formatSets(log.sets)
  if (sets) parts.push(sets)
  const on = (f: BlockLog['fields'][number]) => log.fields.includes(f)
  if (on('rounds') && log.rounds.trim()) {
    parts.push(log.extraReps.trim() ? `${log.rounds.trim()}+${log.extraReps.trim()}` : `${log.rounds.trim()} rounds`)
  }
  if (on('time') && log.time.trim()) parts.push(normalizeTime(log.time))
  if (on('distance') && log.distance.trim()) parts.push(`${log.distance.trim()}m`)
  if (on('result') && log.result.trim()) parts.push(log.result.trim())
  const notes = log.notes.trim()
  const main = parts.join(', ')
  if (main && notes) return `${main}. ${notes}`
  return main || notes
}

export interface WorkoutCopyBlock {
  label: string
  log?: BlockLog
}

/** All blocks of a day, labelled, skipping blocks with nothing logged. */
export function formatWorkoutForSheet(title: string, blocks: WorkoutCopyBlock[]): string {
  const lines = blocks
    .map((b) => ({ label: b.label, text: b.log ? formatLogForSheet(b.log) : '' }))
    .filter((b) => b.text)
    .map((b) => `${b.label}: ${b.text}`)
  return lines.length ? [title, ...lines].join('\n') : ''
}

/** True when a log has anything worth keeping. */
export function logHasContent(log: BlockLog | undefined): boolean {
  return !!log && formatLogForSheet(log) !== ''
}
