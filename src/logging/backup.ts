/**
 * Backup file: every block log and timer setup, as JSON.
 * Restoring merges by key (logs by blockKey, timer setups by id):
 * new records are added, and for records on both sides the one updated
 * most recently wins, so restoring twice never creates duplicates.
 */
import type { TimerSetupRecord } from '../storage/dataDb'
import type { BlockLog } from './types'

export interface Backup {
  app: 'train'
  type: 'backup'
  version: 1
  exportedAt: string
  logs: BlockLog[]
  timerSetups: TimerSetupRecord[]
}

export class BackupError extends Error {}

export function makeBackup(logs: BlockLog[], timerSetups: TimerSetupRecord[], now = new Date()): Backup {
  return { app: 'train', type: 'backup', version: 1, exportedAt: now.toISOString(), logs, timerSetups }
}

export function parseBackup(json: string): Backup {
  let data: unknown
  try {
    data = JSON.parse(json)
  } catch {
    throw new BackupError('That file is not a Train backup (not valid JSON).')
  }
  const b = data as Partial<Backup>
  if (!b || b.app !== 'train' || b.type !== 'backup') throw new BackupError('That file is not a Train backup.')
  if (b.version !== 1) throw new BackupError(`This backup is from a newer version of Train (v${b.version}).`)
  const logs = Array.isArray(b.logs) ? b.logs.filter((l) => l && typeof l.blockKey === 'string' && l.block) : []
  const timerSetups = Array.isArray(b.timerSetups) ? b.timerSetups.filter((t) => t && typeof t.id === 'string') : []
  return { ...(b as Backup), logs, timerSetups }
}

export interface MergeResult<T> {
  /** Records to write (new or newer than what is stored). */
  toWrite: T[]
  added: number
  updated: number
  unchanged: number
}

/** Merge incoming records into existing ones by key; newest updatedAt wins. */
export function mergeRecords<T extends { updatedAt?: string }>(existing: T[], incoming: T[], keyOf: (r: T) => string): MergeResult<T> {
  const current = new Map(existing.map((r) => [keyOf(r), r]))
  const result: MergeResult<T> = { toWrite: [], added: 0, updated: 0, unchanged: 0 }
  const seen = new Map<string, T>()
  // Collapse duplicates inside the file first.
  for (const r of incoming) {
    const k = keyOf(r)
    const prev = seen.get(k)
    if (!prev || (r.updatedAt ?? '') > (prev.updatedAt ?? '')) seen.set(k, r)
  }
  for (const [k, r] of seen) {
    const have = current.get(k)
    if (!have) {
      result.toWrite.push(r)
      result.added++
    } else if ((r.updatedAt ?? '') > (have.updatedAt ?? '')) {
      result.toWrite.push(r)
      result.updated++
    } else result.unchanged++
  }
  return result
}
