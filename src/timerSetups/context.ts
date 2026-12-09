import { createContext, useContext } from 'react'
import type { BlockKind } from '../routine/types'
import type { TimerDraft, TimerSetup } from './types'

export interface TimerSetupsApi {
  /** Every stored setup, including deleted tombstones. */
  all: readonly TimerSetup[]
  /** A block's live setups, in order. */
  forBlock: (blockKey: string) => TimerSetup[]
  /** Replace a block's setups with these (empty list removes them all). */
  saveBlock: (blockKey: string, source: { kind: BlockKind; text: string }, drafts: TimerDraft[]) => Promise<void>
  /** Re-read from the device (after restoring a backup). */
  reload: () => Promise<void>
}

export const TimerSetupsContext = createContext<TimerSetupsApi | null>(null)

export function useTimerSetups(): TimerSetupsApi {
  const api = useContext(TimerSetupsContext)
  if (!api) throw new Error('useTimerSetups must be used inside <TimerSetupsProvider>')
  return api
}
