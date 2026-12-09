import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { loadTimerSetups, saveTimerSetups } from '../storage/dataDb'
import { TimerSetupsContext, type TimerSetupsApi } from './context'
import { blockChanges, liveForBlock } from './store'
import { isTimerSetup, type TimerSetup } from './types'

/** Holds saved timer setups (IndexedDB "timerSetups" store, part of backups). */
export function TimerSetupsProvider({ children }: { children: ReactNode }) {
  const [byId, setById] = useState<ReadonlyMap<string, TimerSetup>>(new Map())

  const reload = useCallback(async () => {
    const records = (await loadTimerSetups()).filter(isTimerSetup)
    setById(new Map(records.map((r) => [r.id, r])))
  }, [])

  useEffect(() => {
    // Async load from IndexedDB (an external system); state is set when it resolves.
    // oxlint-disable-next-line react/set-state-in-effect
    reload().catch((e) => console.error('Loading timer setups failed', e))
  }, [reload])

  const all = useMemo(() => [...byId.values()], [byId])

  const saveBlock = useCallback<TimerSetupsApi['saveBlock']>(
    async (blockKey, source, drafts) => {
      const changes = blockChanges(all, blockKey, source, drafts)
      setById((prev) => {
        const next = new Map(prev)
        for (const c of changes) next.set(c.id, c)
        return next
      })
      await saveTimerSetups(changes)
    },
    [all],
  )

  const forBlock = useCallback((blockKey: string) => liveForBlock(all, blockKey), [all])

  const api = useMemo<TimerSetupsApi>(() => ({ all, forBlock, saveBlock, reload }), [all, forBlock, saveBlock, reload])
  return <TimerSetupsContext.Provider value={api}>{children}</TimerSetupsContext.Provider>
}
