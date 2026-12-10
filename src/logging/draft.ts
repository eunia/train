import type { Block } from '../routine/types'
import { localIsoDate } from '../routine/select'
import { defaultFields, defaultSetCount, plannedReps } from './defaults'
import type { BlockLog, BlockSnapshot } from './types'
import { preferredUnit } from './unitPrefs'

/** What a block's log form shows before anything is typed. Nothing is stored until the first edit. */
export function draftLog(block: Block, snapshot: BlockSnapshot): BlockLog {
  const unit = preferredUnit(snapshot.exerciseKeys[0])
  // Reps start at the plan ("6 Dual DB RDLs"); you only change them if a set went differently.
  const reps = String(plannedReps(block.content.text) ?? '')
  return {
    blockKey: block.key,
    date: '',
    sets: Array.from({ length: defaultSetCount(block.content.text) }, () => ({ weight: '', unit, reps })),
    fields: defaultFields(block.content.text),
    time: '',
    rounds: '',
    extraReps: '',
    distance: '',
    result: '',
    notes: '',
    block: snapshot,
    createdAt: '',
    updatedAt: '',
  }
}

/** Apply a change to a block's log, creating it from the draft on the first edit. */
export function editLog(
  prev: BlockLog | undefined,
  draft: BlockLog,
  snapshot: BlockSnapshot,
  change: (l: BlockLog) => Partial<BlockLog>,
): BlockLog {
  const base = prev ?? { ...draft, date: localIsoDate(), createdAt: new Date().toISOString() }
  // Keep the snapshot current with the latest import.
  return { ...base, ...change(base), block: snapshot, updatedAt: new Date().toISOString() }
}
