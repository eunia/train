import type { BlockKind } from '../routine/types'
import type { TimerConfig } from '../timer'

/** The timer types offered on cards, in picker order. */
export type SetupTimerType = 'countdown' | 'emom' | 'amrap' | 'work-rest' | 'for-time'
export const SETUP_TYPES: readonly SetupTimerType[] = ['countdown', 'emom', 'amrap', 'work-rest', 'for-time']
export const SETUP_TYPE_NAMES: Record<SetupTimerType, string> = {
  countdown: 'Countdown',
  emom: 'Every X for Y',
  amrap: 'AMRAP',
  'work-rest': 'Work / Rest',
  'for-time': 'Stopwatch',
}

/** A timer config as saved on a card: no get-ready (a global preference) and no label (kept beside it). */
export type SetupConfig = Extract<TimerConfig, { type: SetupTimerType }>

/**
 * One saved timer on a block, e.g. "Pigeon L", countdown 0:30.
 * (A type alias rather than an interface so it fits dataDb's generic TimerSetupRecord.)
 */
export type TimerSetup = {
  id: string
  /** Stable block key from the routine ("2026-11-09/lower/prep"), so setups survive re-imports. */
  blockKey: string
  /** Optional name shown on the Start button. */
  label: string
  config: SetupConfig
  /** Position among the block's timers. */
  order: number
  /** The block as it was when saved, to offer this setup on similar blocks in other weeks. */
  source: { kind: BlockKind; text: string }
  createdAt: string
  updatedAt: string
  /** Deleted setups are kept as tombstones so restoring an older backup doesn't bring them back. */
  deleted?: boolean
}

/** A timer not (yet) saved: from the picker, a suggestion, or the sheet's text. */
export interface TimerDraft {
  /** Set when editing a saved setup. */
  id?: string
  label: string
  config: SetupConfig
}

export function isTimerSetup(r: unknown): r is TimerSetup {
  const t = r as Partial<TimerSetup> | null
  return (
    !!t &&
    typeof t.id === 'string' &&
    typeof t.blockKey === 'string' &&
    typeof t.config === 'object' &&
    t.config !== null &&
    SETUP_TYPES.includes((t.config as { type: SetupTimerType }).type) &&
    typeof t.source === 'object'
  )
}
