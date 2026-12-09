/**
 * Offer timers saved on one block for a similar block in another week:
 * same block kind and either the same timing line ("Every 2:00 X 8:00"),
 * mostly the same lines, or mostly the same exercises.
 */
import { extractExercises, setSimilarity } from '../logging/exercise'
import type { BlockKind } from '../routine/types'
import type { TimerSetup } from './types'

const MIN_SCORE = 0.5
const TIMING_LINE = /\bevery\s+\d{0,3}:\d{2}|\be\d*mom\b|\bamrap\s*\d|\d:\d{2}\s*on\b|\bfor time\b/i

const lines = (text: string) =>
  text
    .split('\n')
    .map((l) => l.trim().toLowerCase().replace(/\s+/g, ' '))
    .filter((l) => l && !/^(?:-\s*){3,}$/.test(l))

/** The format line without trailing detail: "Every 2:00 X 8:00 (4 sets)" -> "every 2:00 x 8:00". */
function timingLine(text: string): string | undefined {
  const l = lines(text).find((x) => TIMING_LINE.test(x))
  return l?.replace(/\(.*$/, '').replace(/[:\s]+$/, '').trim()
}

/** 0..1: how alike two blocks' texts are for the purpose of reusing timers. */
export function blockSimilarity(a: string, b: string): number {
  const ta = timingLine(a)
  if (ta && ta === timingLine(b)) return 1
  const byLines = setSimilarity(lines(a), lines(b))
  const byExercises = setSimilarity(
    extractExercises(a).map((e) => e.key),
    extractExercises(b).map((e) => e.key),
  )
  return Math.max(byLines, byExercises)
}

/** Setups from the most similar other block, in order; empty if none is similar enough. */
export function suggestFromHistory(blockKey: string, kind: BlockKind, text: string, all: Iterable<TimerSetup>): TimerSetup[] {
  if (!text.trim()) return []
  const byBlock = new Map<string, TimerSetup[]>()
  for (const s of all) {
    if (s.deleted || s.blockKey === blockKey || s.source.kind !== kind) continue
    byBlock.set(s.blockKey, [...(byBlock.get(s.blockKey) ?? []), s])
  }
  let best: { score: number; updatedAt: string; setups: TimerSetup[] } | undefined
  for (const setups of byBlock.values()) {
    const score = blockSimilarity(text, setups[0].source.text)
    const updatedAt = setups.reduce((m, s) => (s.updatedAt > m ? s.updatedAt : m), '')
    if (score < MIN_SCORE) continue
    if (!best || score > best.score || (score === best.score && updatedAt > best.updatedAt)) best = { score, updatedAt, setups }
  }
  return best ? [...best.setups].sort((x, y) => x.order - y.order) : []
}
