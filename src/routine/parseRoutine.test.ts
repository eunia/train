// Parser tests against a synthetic workbook with made-up content.
import { describe, expect, it } from 'vitest'
import { buildXlsx, type TestCell } from '../test/buildXlsx'
import { readXlsx } from '../xlsx/readXlsx'
import { parseRoutine, RoutineParseError } from './parseRoutine'
import { mostRecentWeek } from './select'
import { cleanText, splitDividers } from './text'

const LINK = 'https://example.com/video'
const week = (date: string, label: string): TestCell[][] => [
  [{ date }, { text: 'Video Movement Library', link: 'https://example.com/playlist' }],
  [label, 'Lower', 'Upper'],
  ['Prep', 'warm up a\n- - - - - - \nwarm up b\n\n\n   ', 'upper prep'],
  ['Coach Notes', null, { text: 'Demo move', link: LINK }],
  ['Main Move ', 'Every 2:00 X 8:00\n5 squats', 'press'],
  ['coach notes', 'build up', ''],
  // no Client Notes row here
  ['ACCESSORY  ', '3 rounds', '3 rounds upper'],
  ['Coach Notes', '1, 2, 3', null],
  ['Client Notes', 'felt fine', '   '],
  ['Condi', 'AMRAP 10', 'for time'],
  ['Coach Notes'],
  ['Client Notes', 'note a', null],
  [null, 'extra line', null],
  [],
]

const workbook = () =>
  readXlsx(
    buildXlsx([
      { name: 'Later ', rows: [[null, 'bench, rower', 'cable'], ...week('2026-02-02', 'Week 1')] },
      { name: 'Earlier', rows: [[], [null, 'legs kit', 'arms kit'], ...week('2026-01-05', ' '), ...week('2026-01-12', 'Week 2')] },
    ]),
  )

describe('parseRoutine (synthetic workbook)', () => {
  const routine = parseRoutine(workbook(), { fileName: 'test.xlsx', now: new Date('2026-03-01T00:00:00Z') })

  it('orders months chronologically and finds every week', () => {
    expect(routine.months.map((m) => m.name)).toEqual(['Earlier', 'Later'])
    expect(routine.months.map((m) => m.weeks.length)).toEqual([2, 1])
  })

  it('reads dates, week numbers (blank label = position), and playlist links', () => {
    const [w1, w2] = routine.months[0].weeks
    expect(w1.startDate).toBe('2026-01-05')
    expect(w1.number).toBe(1)
    expect(w2.number).toBe(2)
    expect(w1.playlist).toEqual({ text: 'Video Movement Library', link: 'https://example.com/playlist' })
  })

  it('reads equipment per day, wherever the row is above the first week', () => {
    expect(routine.months[0].weeks[0].days.map((d) => d.equipment)).toEqual(['legs kit', 'arms kit'])
    expect(routine.months[1].weeks[0].days.map((d) => d.equipment)).toEqual(['bench, rower', 'cable'])
  })

  it('matches labels trimmed and case-insensitively', () => {
    const lower = routine.months[0].weeks[0].days[0]
    expect(lower.blocks.map((b) => b.kind)).toEqual(['prep', 'main-move', 'accessory', 'condi'])
    expect(lower.blocks[2].label).toBe('ACCESSORY')
    expect(lower.blocks[1].coachNotes?.text).toBe('build up')
  })

  it('keeps line breaks, trims trailing blank lines', () => {
    expect(routine.months[0].weeks[0].days[0].blocks[0].content.text).toBe('warm up a\n- - - - - -\nwarm up b')
  })

  it('handles missing and empty notes rows', () => {
    const [lower, upper] = routine.months[0].weeks[0].days
    expect(lower.blocks[1].clientNotes).toBeUndefined() // row missing
    expect(upper.blocks[2].clientNotes).toBeUndefined() // whitespace only
    expect(lower.blocks[3].coachNotes).toBeUndefined() // row empty
    expect(upper.blocks[1].coachNotes).toBeUndefined() // empty string
  })

  it('attaches unlabeled rows to the block above', () => {
    const condi = routine.months[0].weeks[0].days[0].blocks[3]
    expect(condi.clientNotes?.text).toBe('note a')
    expect(condi.extraNotes).toEqual([{ text: 'extra line' }])
  })

  it('keeps results written into Coach Notes as-is', () => {
    expect(routine.months[0].weeks[0].days[0].blocks[2].coachNotes).toEqual({ text: '1, 2, 3' })
  })

  it('keeps hyperlinks with the cell text as the label', () => {
    const prep = routine.months[0].weeks[0].days[1].blocks[0]
    expect(prep.coachNotes).toEqual({ text: 'Demo move', link: LINK })
    expect(prep.links).toEqual([{ label: 'Demo move', url: LINK, source: 'coach' }])
  })

  it('gives stable, unique keys that survive re-import', () => {
    const keys = routine.months.flatMap((m) => m.weeks.flatMap((w) => [w.key, ...w.days.flatMap((d) => [d.key, ...d.blocks.map((b) => b.key)])]))
    expect(new Set(keys).size).toBe(keys.length)
    expect(routine.months[0].weeks[0].days[0].blocks[1].key).toBe('2026-01-05/lower/main-move')
    const again = parseRoutine(workbook(), { now: new Date() })
    const keys2 = again.months.flatMap((m) => m.weeks.flatMap((w) => [w.key, ...w.days.flatMap((d) => [d.key, ...d.blocks.map((b) => b.key)])]))
    expect(keys2).toEqual(keys)
  })

  it('picks the most recent started week', () => {
    expect(mostRecentWeek(routine, '2026-01-20')?.key).toBe('2026-01-12')
    expect(mostRecentWeek(routine, '2027-01-01')?.key).toBe('2026-02-02')
    expect(mostRecentWeek(routine, '2025-01-01')?.key).toBe('2026-02-02')
  })

  it('rejects a workbook with no weeks', () => {
    expect(() => parseRoutine(readXlsx(buildXlsx([{ name: 'X', rows: [['hello']] }])))).toThrow(RoutineParseError)
  })
})

describe('text helpers', () => {
  it('cleanText keeps inner breaks and indents', () => {
    expect(cleanText('\n a\n\n   b  \r\n\n  ')).toBe(' a\n\n   b')
  })
  it('splitDividers finds "- - - - - -" lines', () => {
    expect(splitDividers('a\n- - - - - -\nb')).toEqual([
      { type: 'text', text: 'a' },
      { type: 'divider' },
      { type: 'text', text: 'b' },
    ])
  })
})
