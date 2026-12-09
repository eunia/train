import type { WeightUnit } from './types'

/** Last lb/kg choice per exercise (normalised name). Small, so localStorage. */
const KEY = 'train:units'

function read(): Record<string, WeightUnit> {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, WeightUnit>
  } catch {
    return {}
  }
}

export function preferredUnit(exerciseKey: string | undefined): WeightUnit {
  return (exerciseKey && read()[exerciseKey]) || 'lb'
}

export function rememberUnit(exerciseKey: string | undefined, unit: WeightUnit): void {
  if (!exerciseKey) return
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...read(), [exerciseKey]: unit }))
  } catch {
    // ignore quota/private mode
  }
}
