/**
 * On-device database for things the user creates: block logs and timer
 * setups. Deliberately separate from the "train" database that holds the
 * imported routine, so re-importing a sheet can never touch this data and
 * the two can change schema independently.
 *
 *  - "logs":        BlockLog, keyed by blockKey
 *  - "timerSetups": saved timer setups, keyed by `id` (written by the timer
 *                   feature; included in backups)
 */
import type { BlockLog } from '../logging/types'

const DB_NAME = 'train-data'
const DB_VERSION = 1
export const LOGS = 'logs'
export const TIMER_SETUPS = 'timerSetups'

/** A saved timer setup. Only `id` is required here; the timer owns the rest. */
export interface TimerSetupRecord {
  id: string
  updatedAt?: string
  [key: string]: unknown
}

let dbPromise: Promise<IDBDatabase> | undefined

export function openDataDb(): Promise<IDBDatabase> {
  dbPromise ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains(LOGS)) db.createObjectStore(LOGS, { keyPath: 'blockKey' })
      if (!db.objectStoreNames.contains(TIMER_SETUPS)) db.createObjectStore(TIMER_SETUPS, { keyPath: 'id' })
    }
    req.onsuccess = () => {
      const db = req.result
      db.onversionchange = () => {
        db.close()
        dbPromise = undefined
      }
      resolve(db)
    }
    req.onerror = () => {
      dbPromise = undefined
      reject(req.error)
    }
  })
  return dbPromise
}

function done(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
    tx.onabort = () => reject(tx.error)
  })
}

export async function getAll<T>(store: string): Promise<T[]> {
  const db = await openDataDb()
  const tx = db.transaction(store, 'readonly')
  const req = tx.objectStore(store).getAll()
  await done(tx)
  return req.result as T[]
}

export async function putAll(store: string, records: unknown[]): Promise<void> {
  if (!records.length) return
  const db = await openDataDb()
  const tx = db.transaction(store, 'readwrite')
  const os = tx.objectStore(store)
  for (const r of records) os.put(r)
  await done(tx)
}

export const loadLogs = () => getAll<BlockLog>(LOGS)
export const saveLogs = (logs: BlockLog[]) => putAll(LOGS, logs)
export const loadTimerSetups = () => getAll<TimerSetupRecord>(TIMER_SETUPS)
export const saveTimerSetups = (setups: TimerSetupRecord[]) => putAll(TIMER_SETUPS, setups)
