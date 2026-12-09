import type { BlockKind } from '../routine/types'

export type WeightUnit = 'lb' | 'kg'

export interface SetEntry {
  weight: string
  unit: WeightUnit
  reps: string
}

export type OptionalField = 'time' | 'rounds' | 'distance' | 'result'

/**
 * What was logged for one block. One log per block, keyed by the block's
 * stable key from the routine. A snapshot of the block is stored with it,
 * so a log stays readable (and usable as history) even if a re-imported
 * sheet no longer contains that block.
 */
export interface BlockLog {
  blockKey: string
  /** Day the block was done, YYYY-MM-DD (local). */
  date: string
  sets: SetEntry[]
  /** Optional fields turned on for this block. */
  fields: OptionalField[]
  /** mm:ss */
  time: string
  rounds: string
  extraReps: string
  /** metres */
  distance: string
  result: string
  notes: string
  block: BlockSnapshot
  createdAt: string
  updatedAt: string
}

export interface BlockSnapshot {
  weekKey: string
  weekStartDate?: string
  month: string
  weekNumber: number
  dayName: string
  kind: BlockKind
  label: string
  /** Normalised exercise keys, in order (first is the main one). */
  exerciseKeys: string[]
  /** Display names, same order. */
  exerciseNames: string[]
}
