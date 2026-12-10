/**
 * Weights come in steps (dumbbells, kettlebells, plates), so the log offers
 * those instead of a keyboard, plus a few best guesses from the set before
 * and from last time.
 */
import type { SetEntry, WeightUnit } from './types'

const range = (from: number, to: number, step: number) =>
  Array.from({ length: Math.round((to - from) / step) + 1 }, (_, i) => +(from + i * step).toFixed(2))

const STEPS: Record<WeightUnit, number[]> = {
  lb: [2, 3, 5, 8, 10, 12, 15, ...range(17.5, 50, 2.5), ...range(55, 400, 5)],
  kg: [...range(1, 10, 1), ...range(12, 40, 2), ...range(42.5, 200, 2.5)],
}

const num = (s: string) => Number(s)
const clean = (n: number) => String(+n.toFixed(2))

/** Every weight the wheel offers for a unit, with any extra values (e.g. one already logged) slotted in. */
export function weightSteps(unit: WeightUnit, extra: string[] = []): string[] {
  const all = new Set(STEPS[unit].map(clean))
  for (const e of extra) if (e && Number.isFinite(num(e)) && num(e) > 0) all.add(clean(num(e)))
  return [...all].sort((a, b) => num(a) - num(b))
}

/** The step next to `weight`, up (+1) or down (-1). */
export function stepFrom(weight: string, unit: WeightUnit, dir: 1 | -1): string | undefined {
  const steps = weightSteps(unit, [weight])
  const i = steps.indexOf(clean(num(weight)))
  return i < 0 ? undefined : steps[i + dir]
}

/**
 * Weights from last time's result text, one per set where possible:
 * "15, 20, 25, 30" -> 15,20,25,30; "30x8, 35x6" -> 30,35; "20kg, 22.5kg" -> 20,22.5.
 * Anything that isn't clearly a list of weights gives nothing.
 */
export function weightsFromText(text: string): string[] {
  const first = text.split(/\n|\.\s/)[0]
  const out: string[] = []
  for (const token of first.split(/,|;/)) {
    const m = /^\s*(\d+(?:\.\d+)?)\s*(?:kg|lbs?)?\s*(?:x\s*\d+)?\s*$/i.exec(token)
    if (!m) return out.length >= 2 ? out : []
    out.push(clean(num(m[1])))
  }
  return out
}

/**
 * A few weights to offer for set `index`: the set before's weight (sets are
 * often the same or one step up), last time's weight for this set, and the
 * steps either side. Sorted, at most 5.
 */
export function weightGuesses(index: number, sets: SetEntry[], last: string[], unit: WeightUnit): string[] {
  const prev = [...sets.slice(0, index)].reverse().find((s) => s.weight)?.weight
  const lastHere = last[index] ?? last[last.length - 1]
  const anchor = prev ?? lastHere
  const picks = [
    prev,
    lastHere,
    anchor && stepFrom(anchor, unit, 1),
    anchor && stepFrom(anchor, unit, -1),
    lastHere && stepFrom(lastHere, unit, 1),
    prev && lastHere && stepFrom(prev, unit, 1) && stepFrom(stepFrom(prev, unit, 1)!, unit, 1),
  ]
  const out: string[] = []
  for (const p of picks) if (p && !out.includes(clean(num(p))) && out.length < 5) out.push(clean(num(p)))
  return out.sort((a, b) => num(a) - num(b))
}

/**
 * The three weights offered right on a log row: last time's weight for this
 * set (else the set before's) with a step either side. If the set just
 * before is two steps away, it takes the place of the step on its side.
 */
export function rowGuesses(index: number, sets: SetEntry[], last: string[], unit: WeightUnit): string[] {
  const prev = sets[index - 1]?.weight || undefined
  const lastHere = last[index] ?? last[last.length - 1]
  const center = lastHere ?? prev
  if (!center || !Number.isFinite(num(center))) return []
  let below = stepFrom(center, unit, -1)
  let above = stepFrom(center, unit, 1)
  if (prev && Number.isFinite(num(prev))) {
    if (below && prev === stepFrom(below, unit, -1)) below = prev
    if (above && prev === stepFrom(above, unit, 1)) above = prev
  }
  const out: string[] = []
  for (const w of [below, center, above]) if (w && !out.includes(clean(num(w)))) out.push(clean(num(w)))
  return out
}
