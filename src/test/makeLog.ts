import type { BlockLog, BlockSnapshot } from '../logging/types'

/** A BlockLog with made-up defaults, for tests. */
export function makeLog(partial: Partial<BlockLog> & { blockKey: string }): BlockLog {
  const block: BlockSnapshot = {
    weekKey: '2026-01-05',
    weekStartDate: '2026-01-05',
    month: 'January',
    weekNumber: 1,
    dayName: 'Lower',
    kind: 'main-move',
    label: 'Main Move',
    exerciseKeys: ['reverse lunge'],
    exerciseNames: ['Dual DB Reverse Lunges'],
  }
  return {
    date: '2026-01-06',
    sets: [],
    fields: [],
    time: '',
    rounds: '',
    extraReps: '',
    distance: '',
    result: '',
    notes: '',
    createdAt: '2026-01-06T10:00:00.000Z',
    updatedAt: '2026-01-06T10:00:00.000Z',
    ...partial,
    block: { ...block, ...partial.block },
  }
}
