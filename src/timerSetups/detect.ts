/**
 * Timers implied by the trainer's text, so a timed block can start with one
 * tap before anything is set up. Recognises (case-insensitive, anywhere in
 * the block):
 *
 *   "Every 2:00 X 8:00"     -> every 2:00 for 8:00 (4 rounds)
 *   "EMOM 6", "E2MOM 10"    -> every 1:00 x 6, every 2:00 x 5
 *   "AMRAP12", "AMRAP 10"   -> AMRAP 12:00
 *   "2:00 on/ 1:00 off"     -> work/rest, rounds from "N rounds" or the set count
 *   "... for time"          -> stopwatch
 *
 * A block with none of those gets a countdown for each line that holds a
 * time, e.g. "1:00 treadmill" or ":30-1:00 Childs pose" (the lower bound).
 * "each"/"ea" on such a line means one timer per side ("Pigeon :30 ea" ->
 * Pigeon 1/2, Pigeon 2/2), or one per listed part
 * ("Plank Series :20 each - Side, Side, Regular" -> three timers).
 */
import { defaultSetCount } from '../logging/defaults'
import type { TimerDraft } from './types'

const TIME = String.raw`(\d{0,3}):(\d{2})`

function secs(m: string | undefined, s: string): number {
  return Number(m || 0) * 60 + Number(s)
}

function blockFormat(text: string): TimerDraft | undefined {
  let m = new RegExp(String.raw`\bevery\s+${TIME}\s*(?:x|for)\s*${TIME}`, 'i').exec(text)
  if (m) {
    const interval = secs(m[1], m[2])
    const total = secs(m[3], m[4])
    if (interval > 0 && total >= interval) return { label: '', config: { type: 'emom', interval, rounds: Math.floor(total / interval) } }
  }
  m = /\be(\d*)mom\s*(\d+)/i.exec(text)
  if (m) {
    const every = Number(m[1] || 1)
    const minutes = Number(m[2])
    if (every > 0 && minutes >= every) return { label: '', config: { type: 'emom', interval: every * 60, rounds: Math.floor(minutes / every) } }
  }
  m = /\bamrap\s*(\d+)(?::(\d{2}))?/i.exec(text)
  if (m && Number(m[1]) > 0) {
    return { label: '', config: { type: 'amrap', duration: m[2] ? secs(m[1], m[2]) : Number(m[1]) * 60 } }
  }
  m = new RegExp(String.raw`${TIME}\s*on\s*[/,]?\s*${TIME}\s*off`, 'i').exec(text)
  if (m) {
    const work = secs(m[1], m[2])
    const rest = secs(m[3], m[4])
    const rounds = /\b(\d+)\s*(?:rounds?|sets?)\b/i.exec(text)
    if (work > 0) return { label: '', config: { type: 'work-rest', work, rest, rounds: rounds ? Number(rounds[1]) : defaultSetCount(text) } }
  }
  if (/\bfor time\b/i.test(text)) return { label: '', config: { type: 'for-time' } }
  return undefined
}

const EACH = /\(\s*(?:ea|each)\s*\)|\b(?:ea|each)\b\.?/gi

const tidy = (s: string) => s.replace(/^[\s+\-–:]+|[\s\-–:,]+$/g, '').replace(/\s+/g, ' ')
const capital = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : '')

/** "1:00 treadmill" -> "Treadmill"; ":30-1:00 Childs pose" -> "Childs pose". */
function lineLabel(line: string, match: RegExpExecArray): string {
  return capital(tidy((line.slice(0, match.index) + ' ' + line.slice(match.index + match[0].length)).replace(EACH, ' ')))
}

/** One timer per side / per listed part for an "each" line. */
function eachTimers(label: string, duration: number): TimerDraft[] {
  const [base, list] = label.split(/\s+[-–]\s+/, 2)
  const parts = list?.split(',').map((p) => tidy(p)).filter(Boolean) ?? []
  const names = parts.length >= 2 ? parts.map((p) => `${tidy(base)} · ${capital(p)}`) : [1, 2].map((n) => `${label} · ${n}/2`.trim())
  return names.map((name) => ({ label: name.replace(/^· /, ''), config: { type: 'countdown', duration } }))
}

function lineCountdowns(text: string): TimerDraft[] {
  const out: TimerDraft[] = []
  const timeOnLine = new RegExp(String.raw`(?:^|[\s+])${TIME}(?:\s*-\s*\d{0,3}:\d{2})?(?:\s*(?:ea|each)\b)?`, 'i')
  for (const raw of text.split('\n')) {
    const line = raw.trim()
    const m = timeOnLine.exec(line)
    if (!m) continue
    const duration = secs(m[1], m[2])
    if (duration <= 0) continue
    const label = lineLabel(line, m)
    if (new RegExp(EACH.source, 'i').test(line)) out.push(...eachTimers(label, duration))
    else out.push({ label, config: { type: 'countdown', duration } })
  }
  return out
}

export function detectTimers(text: string): TimerDraft[] {
  if (!text.trim()) return []
  const format = blockFormat(text)
  return format ? [format] : lineCountdowns(text)
}
