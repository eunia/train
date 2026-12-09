import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { Routine } from '../routine/types'
import { loadLogs, saveLogs } from '../storage/dataDb'
import { buildHistory } from './history'
import { LogsContext, type LogsApi } from './logsContext'
import type { BlockLog } from './types'

const SAVE_DELAY_MS = 300
/**
 * Write-ahead journal: every change is also written synchronously to
 * localStorage, and removed once IndexedDB has committed it. If the app is
 * killed before the IndexedDB write finishes, the journal is replayed on
 * the next launch, so nothing typed is lost.
 */
const JOURNAL_KEY = 'train:pending-logs'

function readJournal(): Record<string, BlockLog> {
  try {
    return JSON.parse(localStorage.getItem(JOURNAL_KEY) ?? '{}') as Record<string, BlockLog>
  } catch {
    return {}
  }
}

function writeJournal(entries: Map<string, BlockLog>): void {
  try {
    if (entries.size) localStorage.setItem(JOURNAL_KEY, JSON.stringify(Object.fromEntries(entries)))
    else localStorage.removeItem(JOURNAL_KEY)
  } catch {
    // Quota or private mode: IndexedDB still gets the write.
  }
}

const newer = (a: BlockLog, b: BlockLog | undefined) => !b || a.updatedAt >= b.updatedAt

/**
 * Holds all block logs in memory and writes changes to IndexedDB as you
 * type (debounced), and immediately when the app is hidden or closed, so
 * switching apps mid-workout never loses anything.
 */
export function LogsProvider({ routine, children }: { routine: Routine | undefined; children: ReactNode }) {
  const [logs, setLogs] = useState<ReadonlyMap<string, BlockLog>>(new Map())
  const [ready, setReady] = useState(false)
  const current = useRef<Map<string, BlockLog>>(new Map())
  const pending = useRef(new Map<string, BlockLog>(Object.entries(readJournal())))
  const timer = useRef<number | undefined>(undefined)

  const flush = useCallback(async () => {
    window.clearTimeout(timer.current)
    timer.current = undefined
    if (!pending.current.size) return
    const batch = [...pending.current.values()]
    try {
      await saveLogs(batch)
      // Drop journal entries that were not changed again while saving.
      for (const l of batch) if (pending.current.get(l.blockKey) === l) pending.current.delete(l.blockKey)
      writeJournal(pending.current)
    } catch (e) {
      console.error('Saving logs failed', e)
    }
  }, [])

  const loadAll = useCallback(async () => {
    const stored = await loadLogs()
    const map = new Map(stored.map((l) => [l.blockKey, l]))
    // Replay anything that never reached IndexedDB.
    for (const l of pending.current.values()) if (newer(l, map.get(l.blockKey))) map.set(l.blockKey, l)
    current.current = map
    setLogs(new Map(map))
    void flush()
  }, [flush])

  const reload = useCallback(async () => {
    await flush()
    await loadAll()
  }, [flush, loadAll])

  useEffect(() => {
    // Async load from IndexedDB (an external system); state is set when it resolves.
    // oxlint-disable-next-line react/set-state-in-effect
    loadAll()
      .catch((e) => console.error('Loading logs failed', e))
      .finally(() => setReady(true))
  }, [loadAll])

  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === 'hidden') void flush()
    }
    const onPageHide = () => void flush()
    document.addEventListener('visibilitychange', onHide)
    window.addEventListener('pagehide', onPageHide)
    return () => {
      document.removeEventListener('visibilitychange', onHide)
      window.removeEventListener('pagehide', onPageHide)
      void flush()
    }
  }, [flush])

  const updateLog = useCallback<LogsApi['updateLog']>(
    (blockKey, update) => {
      const next = update(current.current.get(blockKey))
      current.current.set(blockKey, next)
      pending.current.set(blockKey, next)
      writeJournal(pending.current)
      setLogs(new Map(current.current))
      window.clearTimeout(timer.current)
      timer.current = window.setTimeout(() => void flush(), SAVE_DELAY_MS)
    },
    [flush],
  )

  const history = useMemo(() => buildHistory(routine, logs.values()), [routine, logs])

  const api = useMemo<LogsApi>(() => ({ ready, logs, history, updateLog, flush, reload }), [ready, logs, history, updateLog, flush, reload])
  return <LogsContext.Provider value={api}>{children}</LogsContext.Provider>
}
