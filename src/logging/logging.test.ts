// Exercise matching, defaults and copy formatting, on made-up inputs.
import { describe, expect, it } from 'vitest'
import { defaultFields, defaultSetCount } from './defaults'
import { extractExercises, normalizeExerciseName } from './exercise'
import { formatLogForSheet, formatSets, formatWorkoutForSheet, normalizeTime } from './format'
import { buildHistory, findLastTime, isNumbersOnly } from './history'
import { makeLog } from '../test/makeLog'

const set = (weight: string, reps = '', unit: 'lb' | 'kg' = 'lb') => ({ weight, reps, unit })

describe('normalizeExerciseName', () => {
  it.each([
    ['5 Dual DB Reverse Lunges (ea)', 'reverse lunge'],
    ['Dual DB Reverse Lunges', 'reverse lunge'],
    ['dual db reverse lunge', 'reverse lunge'],
    ['DB Bench Press', 'bench press'],
    ['Alt DB Snatches', 'snatch'],
    ['Alt DB Snatch', 'snatch'],
    ['Sit ups', 'sit up'],
    ['DB Shoulder to OH', 'shoulder to overhead'],
    ['Single Push ups w/ a :10 Rest between', 'single push up'],
    ['Plank Series :20 each - Side, Side, Regular', 'plank serie'],
  ])('%s -> %s', (raw, key) => expect(normalizeExerciseName(raw)).toBe(key))
})

describe('extractExercises', () => {
  it('skips format lines and strips counts', () => {
    expect(extractExercises('Every 2:00 X 8:00 (4 sets)\n6 Dual DB Reverse Lunges (ea)\n+ :30 Wall Sit')).toEqual([
      { display: 'Dual DB Reverse Lunges', key: 'reverse lunge' },
      { display: 'Wall Sit', key: 'wall sit' },
    ])
  })
  it('handles times, distances, calories, EMOM minutes and "N X"', () => {
    const keys = (t: string) => extractExercises(t).map((e) => e.key)
    expect(keys('AMRAP12\n10 Goblet Squats\n250m Row\n15 Cal Row')).toEqual(['goblet squat', 'row'])
    expect(keys('EMOM 6\nMin 1: 5 DB Bench Press\nMin 2: 5 Upper Back Pulling Machine')).toEqual([
      'bench press',
      'upper back pulling machine',
    ])
    expect(keys('1:00 treadmill\n:30-1:00 Childs pose\n- - - - - -\n1-2 Rounds\n10 Glute Bridge Raises')).toEqual([
      'treadmill',
      'child pose',
      'glute bridge raise',
    ])
    expect(keys('Push Ups\nEMOM 5\n2 X  Single Push ups w/ a :10 Rest between')).toEqual(['single push up'])
    expect(keys('Complete the Following for time:\n18 - 14 - 10\nAlt DB Snatch\n200m Run')).toEqual(['run'])
  })
  it('falls back to the first plain line', () => {
    expect(extractExercises('AMRAP6\nincline treadmill')).toEqual([{ display: 'incline treadmill', key: 'incline treadmill' }])
  })
})

describe('defaults', () => {
  it.each([
    ['Every 2:00 X 8:00 (4 sets)\n5 Lunges', 4],
    ['3 Rounds for Quality:\n10 Rows', 3],
    ['1-2 Rounds\n10 Bridges', 2],
    ['Every 2:30 X 10:00\n12 Press', 4],
    ['AMRAP12\n10 Squats', 1],
  ])('row count for %j is %i', (text, n) => expect(defaultSetCount(text)).toBe(n))
  it('turns on rounds for AMRAP and time for "for time"', () => {
    expect(defaultFields('AMRAP10\n...')).toEqual(['rounds'])
    expect(defaultFields('Complete the Following for time:')).toEqual(['time'])
    expect(defaultFields('3 Rounds')).toEqual([])
  })
})

describe('copy formatting', () => {
  it('lists weights in Client Notes style', () => {
    expect(formatSets([set('30', '5'), set('35', '5'), set('40', '5'), set('40', '5')])).toBe('30, 35, 40, 40')
    expect(formatSets([set('10'), set('12.5'), set(''), set('')])).toBe('10, 12.5')
  })
  it('adds reps when they differ, and kg when chosen', () => {
    expect(formatSets([set('15', '8'), set('20', '6')])).toBe('15x8, 20x6')
    expect(formatSets([set('20', '5', 'kg'), set('22.5', '5', 'kg')])).toBe('20kg, 22.5kg')
  })
  it('lists reps when no weight was entered', () => {
    expect(formatSets([set('', '10'), set('', '12')])).toBe('10, 12')
  })
  it('formats AMRAP rounds, time, distance, result and the note', () => {
    expect(formatLogForSheet(makeLog({ blockKey: 'k', fields: ['rounds', 'result'], rounds: '6', result: '9kg bells' }))).toBe('6 rounds, 9kg bells')
    expect(formatLogForSheet(makeLog({ blockKey: 'k', fields: ['rounds'], rounds: '3', extraReps: '17' }))).toBe('3+17')
    expect(
      formatLogForSheet(makeLog({ blockKey: 'k', fields: ['time', 'distance'], time: '641', distance: '480', notes: 'Felt good' })),
    ).toBe('6:41, 480m. Felt good')
    // fields that are turned off are not copied
    expect(formatLogForSheet(makeLog({ blockKey: 'k', fields: [], rounds: '4', notes: 'n' }))).toBe('n')
  })
  it('normalizes mm:ss', () => {
    expect(normalizeTime('641')).toBe('6:41')
    expect(normalizeTime('1305')).toBe('13:05')
    expect(normalizeTime('7:5')).toBe('7:05')
    expect(normalizeTime('8')).toBe('8:00')
  })
  it('copies a whole day, labelled, skipping empty blocks', () => {
    const text = formatWorkoutForSheet('Lower · Week 1 (Jan 5)', [
      { label: 'Prep' },
      { label: 'Main Move', log: makeLog({ blockKey: 'a', sets: [set('10'), set('15')] }) },
      { label: 'Accessory', log: makeLog({ blockKey: 'b' }) },
      { label: 'Condi', log: makeLog({ blockKey: 'c', fields: ['rounds'], rounds: '3', extraReps: '17' }) },
    ])
    expect(text).toBe('Lower · Week 1 (Jan 5)\nMain Move: 10, 15\nCondi: 3+17')
    expect(formatWorkoutForSheet('x', [{ label: 'Prep' }])).toBe('')
  })
})

describe('history helpers', () => {
  it('isNumbersOnly', () => {
    expect(isNumbersOnly('8, 9  9, 11.5, 8, 9')).toBe(true)
    expect(isNumbersOnly('6:41, 9lb db')).toBe(false)
    expect(isNumbersOnly('50, 55, 3 6.5 dbs')).toBe(false)
    expect(isNumbersOnly('Can build')).toBe(false)
  })
  it('matches logs by exercise name and prefers the most recent', () => {
    const older = makeLog({ blockKey: 'w1', sets: [set('10')] })
    const newer = makeLog({ blockKey: 'w2', date: '2026-01-13', sets: [set('12')], block: { ...older.block, weekKey: '2026-01-12', weekStartDate: '2026-01-12' } })
    const other = makeLog({ blockKey: 'w2b', date: '2026-01-14', sets: [set('99')], block: { ...older.block, weekStartDate: '2026-01-12', exerciseKeys: ['rdl'], exerciseNames: ['RDLs'] } })
    const history = buildHistory(undefined, [older, newer, other])
    const current = { ...older.block, blockKey: 'w3', weekKey: '2026-01-19', weekStartDate: '2026-01-19' }
    expect(findLastTime(current, history)).toMatchObject({ similar: false, entry: { blockKey: 'w2', text: '12', date: '2026-01-13', source: 'log' } })
    // never returns a later week or the block itself
    expect(findLastTime({ ...current, weekStartDate: '2026-01-05' }, history)).toBeUndefined()
  })
})

describe('backup merge', () => {
  it('adds new, keeps newer, never duplicates', async () => {
    const { mergeRecords, parseBackup, makeBackup } = await import('./backup')
    const a1 = makeLog({ blockKey: 'a', updatedAt: '2026-01-01T00:00:00Z', notes: 'old' })
    const a2 = makeLog({ blockKey: 'a', updatedAt: '2026-01-02T00:00:00Z', notes: 'new' })
    const b = makeLog({ blockKey: 'b' })
    const c = makeLog({ blockKey: 'c' })
    const r = mergeRecords([a1, b], [a2, b, c, c], (l) => l.blockKey)
    expect(r).toMatchObject({ added: 1, updated: 1, unchanged: 1 })
    expect(r.toWrite.map((l) => [l.blockKey, l.notes])).toEqual([['a', 'new'], ['c', '']])
    // restoring an older copy changes nothing
    expect(mergeRecords([a2], [a1], (l) => l.blockKey)).toMatchObject({ added: 0, updated: 0, unchanged: 1 })
    // round trip
    const parsed = parseBackup(JSON.stringify(makeBackup([a2], [{ id: 't1', updatedAt: 'x' }])))
    expect(parsed.logs).toHaveLength(1)
    expect(parsed.timerSetups).toEqual([{ id: 't1', updatedAt: 'x' }])
    expect(() => parseBackup('{"app":"other"}')).toThrow()
    expect(() => parseBackup('nope')).toThrow()
  })
})

describe('exerciseLine', () => {
  it('finds the exercise line as written', async () => {
    const { exerciseLine, normalizeExerciseName } = await import('./exercise')
    const text = 'Every 2:00 X 8:00 (4 sets)\n8 Dual DB RDLs\n+ :30 Wall Sit'
    expect(exerciseLine(text, normalizeExerciseName('6 DB RDL'))).toBe('8 Dual DB RDLs')
    expect(exerciseLine(text, 'bench press')).toBeUndefined()
  })
})

describe('formatSets with planned reps', () => {
  it('leaves out sets that only have the planned reps once weights are being entered', () => {
    const s = (weight: string, reps: string) => ({ weight, unit: 'lb' as const, reps })
    expect(formatSets([s('15', '6'), s('20', '6'), s('', '6'), s('', '6')])).toBe('15, 20')
    expect(formatSets([s('', '10'), s('', '10')])).toBe('10, 10')
  })
})
