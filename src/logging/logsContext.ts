import { createContext, useContext } from 'react'
import type { HistoryEntry } from './history'
import type { BlockLog } from './types'

export interface LogsApi {
  ready: boolean
  logs: ReadonlyMap<string, BlockLog>
  history: HistoryEntry[]
  /** Update (or create) one block's log. Saved to the device shortly after. */
  updateLog: (blockKey: string, update: (prev: BlockLog | undefined) => BlockLog) => void
  /** Write any pending changes now. */
  flush: () => Promise<void>
  /** Re-read everything from the device (after restoring a backup). */
  reload: () => Promise<void>
}

export const LogsContext = createContext<LogsApi | null>(null)

export function useLogs(): LogsApi {
  const api = useContext(LogsContext)
  if (!api) throw new Error('useLogs must be used inside <LogsProvider>')
  return api
}
