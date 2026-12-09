/**
 * On-device storage (IndexedDB). Nothing leaves the phone.
 *
 * Stores:
 *  - "routine": the single imported Routine under ROUTINE_ID. Re-importing
 *    overwrites only this record.
 *  - Later phases add their own stores (e.g. logged results keyed by
 *    block key) in a DB version upgrade. Importing never touches them.
 */
import type { Routine } from '../routine/types'

const DB_NAME = 'train'
const DB_VERSION = 1
const ROUTINE_STORE = 'routine'
const ROUTINE_ID = 'current'

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains(ROUTINE_STORE)) db.createObjectStore(ROUTINE_STORE)
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

async function run<T>(mode: IDBTransactionMode, fn: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDb()
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(ROUTINE_STORE, mode)
      const req = fn(tx.objectStore(ROUTINE_STORE))
      tx.oncomplete = () => resolve(req.result)
      tx.onerror = () => reject(tx.error)
      tx.onabort = () => reject(tx.error)
    })
  } finally {
    db.close()
  }
}

export async function loadRoutine(): Promise<Routine | undefined> {
  return run<Routine | undefined>('readonly', (s) => s.get(ROUTINE_ID))
}

/** Replace the stored routine. Other stores (logged results) are untouched. */
export async function saveRoutine(routine: Routine): Promise<void> {
  await run('readwrite', (s) => s.put(routine, ROUTINE_ID))
  // Ask iOS/Chrome not to evict our data under storage pressure.
  await navigator.storage?.persist?.().catch(() => false)
}
