/**
 * Parser tests against the real trainer workbook.
 *
 * The workbook holds personal training data, so it is NOT in the repo.
 * Put a copy at test-fixtures/routine.xlsx (gitignored) or point
 * TRAIN_ROUTINE_XLSX at it. Without it these tests are skipped.
 *
 * Assertions use the trainer's programming text and compare everything
 * else (notes, links) against the workbook's own cells, so no personal
 * results are written into this file.
 */
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { getCell, readXlsx, type XlsxWorkbook } from '../xlsx/readXlsx'
import { parseRoutine } from './parseRoutine'
import { mostRecentWeek } from './select'
import { cleanText } from './text'
import type { Routine, Week } from './types'

const path = process.env.TRAIN_ROUTINE_XLSX ?? resolve(process.cwd(), 'test-fixtures/routine.xlsx')
const available = existsSync(path)

describe.skipIf(!available)('parseRoutine (real workbook)', () => {
  let wb: XlsxWorkbook
  let routine: Routine
  if (available) {
    wb = readXlsx(readFileSync(path))
    routine = parseRoutine(wb, { fileName: 'routine.xlsx' })
  }
  const month = (name: string) => routine.months.find((m) => m.name === name)!
  const wk = (name: string, n: number): Week => month(name).weeks.find((w) => w.number === n)!
  const day = (name: string, n: number, d: string) => wk(name, n).days.find((x) => x.name === d)!
  const block = (name: string, n: number, d: string, kind: string) => day(name, n, d).blocks.find((b) => b.kind === kind)!
  /** Raw cell text, cleaned, straight from the workbook. A1-style ref. */
  const raw = (sheet: string, ref: string) => {
    const s = wb.sheets.find((x) => x.name === sheet)!
    const col = ref.charCodeAt(0) - 65
    const cell = getCell(s, Number(ref.slice(1)) - 1, col)!
    return { text: cleanText(cell.text), link: cell.link }
  }

  it('has three month tabs, in date order', () => {
    expect(wb.sheets).toHaveLength(3)
    expect(routine.months.map((m) => m.name)).toEqual(['September', 'October', 'November'])
  })

  it('has four weeks per month, two days per week, four blocks per day', () => {
    expect(routine.months.flatMap((m) => m.weeks)).toHaveLength(12)
    for (const w of routine.months.flatMap((m) => m.weeks)) {
      expect(w.days.map((d) => d.name)).toEqual(['Lower', 'Upper'])
      for (const d of w.days) expect(d.blocks.map((b) => b.kind)).toEqual(['prep', 'main-move', 'accessory', 'condi'])
      expect(w.startDate).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      expect(w.playlist?.text).toBe('Video Movement Library')
      expect(w.playlist?.link).toMatch(/^https:\/\/www\.youtube\.com\/playlist/)
    }
  })

  it('reads week dates and numbers (blank "Week 1" label)', () => {
    expect(month('November').weeks.map((w) => [w.number, w.startDate])).toEqual([
      [1, '2026-11-09'],
      [2, '2026-11-16'],
      [3, '2026-11-30'],
      [4, '2026-12-07'],
    ])
    expect(routine.warnings.some((w) => w.includes('November') && w.includes('assumed Week 1'))).toBe(true)
  })

  it('reads known block text', () => {
    expect(block('November', 1, 'Lower', 'main-move').content.text.startsWith('Every 2:00 X 8:00')).toBe(true)
    expect(block('November', 1, 'Lower', 'main-move').content.text).toBe(
      'Every 2:00 X 8:00 (4 sets)\n5 Dual DB Reverse Lunges (ea)\n+ :30 Wall Sit',
    )
    expect(block('October', 1, 'Upper', 'main-move').content.text).toBe('Every 2:00 X 8:00 (4 sets)\n6 Eccentric DB Bench Press')
    expect(block('November', 3, 'Lower', 'condi').content.text).toBe('AMRAP12\n5 Dual DB Thrusters\n30 Russian Twists\n300m Row')
  })

  it('keeps line breaks and the divider, trims trailing blank lines', () => {
    const prep = block('November', 1, 'Lower', 'prep').content.text
    expect(prep.split('\n')).toContain('- - - - - -')
    expect(prep.startsWith('1:00 treadmill\n')).toBe(true)
    expect(prep.endsWith('6 alt cossack squats')).toBe(true)
    // indented continuation line kept
    expect(block('November', 1, 'Upper', 'prep').content.text).toContain('\n   Front + Lateral Raises, and rear flys')
  })

  it('reads equipment for each day', () => {
    for (const m of routine.months) {
      expect(m.weeks[0].days[0].equipment).toBe('Leg ext, leg press, adduction')
      expect(m.weeks[0].days[1].equipment?.startsWith('Shoulder press, chest press')).toBe(true)
    }
  })

  it('trims "Accessory " labels', () => {
    expect(block('November', 1, 'Lower', 'accessory').label).toBe('Accessory')
  })

  it('finds hyperlinks and keeps cell text as the label', () => {
    const vups = block('November', 1, 'Lower', 'accessory').coachNotes!
    expect(vups.text).toBe('Alt V-ups')
    expect(vups.link).toBe(raw('November', 'B10').link)
    expect(vups.link).toMatch(/^https:\/\/youtu\.be\//)

    const thread = block('November', 1, 'Upper', 'prep').coachNotes!
    expect(thread.text).toBe('Thread the Needle')
    expect(thread.link).toMatch(/^https:\/\/youtube\.com\/shorts\//)

    // multi-line coach note whose cell is linked
    const rdl = block('November', 2, 'Lower', 'main-move').coachNotes!
    expect(rdl.text.endsWith('\nDB RDL')).toBe(true)
    expect(rdl.link).toBeTruthy()

    // link on the workout cell itself, not a note
    const condi = block('September', 4, 'Lower', 'condi')
    expect(condi.content.link).toBe(raw('September', 'B55').link)
    expect(condi.links.map((l) => l.source)).toEqual(['content'])

    const allLinks = routine.months.flatMap((m) => m.weeks.flatMap((w) => w.days.flatMap((d) => d.blocks.flatMap((b) => b.links))))
    expect(allLinks.length).toBe(20)
    for (const l of allLinks) expect(l.url).toMatch(/^https:\/\/(www\.)?(youtube\.com|youtu\.be)\//)
  })

  it('handles missing and empty notes rows', () => {
    // Upper Main Move week 1 Nov: Client Notes row exists but cell is empty
    expect(block('November', 1, 'Upper', 'main-move').clientNotes).toBeUndefined()
    // Week 4 Nov Lower Accessory: Client Notes row is empty for both days
    expect(block('November', 4, 'Lower', 'accessory').clientNotes).toBeUndefined()
    expect(block('November', 4, 'Upper', 'accessory').coachNotes).toBeUndefined()
    // Sept week 1 Condi: empty Coach Notes row
    expect(block('September', 1, 'Lower', 'condi').coachNotes).toBeUndefined()
    // Lower Prep never has coach notes; Upper Prep always does
    expect(block('October', 2, 'Lower', 'prep').coachNotes).toBeUndefined()
  })

  it('attaches the unlabeled row under Client Notes to the block above', () => {
    const condi = block('September', 1, 'Lower', 'condi')
    expect(condi.clientNotes?.text).toBe(raw('September', 'B15').text)
    expect(condi.extraNotes).toEqual([{ text: raw('September', 'B16').text }])
    // nothing else in the workbook has extra rows
    const extras = routine.months.flatMap((m) => m.weeks.flatMap((w) => w.days.flatMap((d) => d.blocks.filter((b) => b.extraNotes.length))))
    expect(extras).toHaveLength(1)
  })

  it('keeps results that landed in Coach Notes exactly as written', () => {
    expect(block('November', 2, 'Upper', 'accessory').coachNotes).toEqual({ text: raw('November', 'C24').text })
    expect(block('October', 3, 'Upper', 'accessory').coachNotes).toEqual({ text: raw('October', 'C40').text })
    expect(block('October', 4, 'Upper', 'condi').coachNotes).toEqual({ text: raw('October', 'C57').text })
    expect(block('September', 2, 'Upper', 'condi').coachNotes).toEqual({ text: raw('September', 'C29').text })
  })

  it('keeps client notes as written', () => {
    expect(block('November', 1, 'Lower', 'main-move').clientNotes).toEqual({ text: raw('November', 'B8').text })
    expect(block('November', 1, 'Upper', 'accessory').clientNotes).toEqual({ text: raw('November', 'C11').text })
  })

  it('gives stable unique keys', () => {
    const keys = routine.months.flatMap((m) => m.weeks.flatMap((w) => [w.key, ...w.days.flatMap((d) => [d.key, ...d.blocks.map((b) => b.key)])]))
    expect(new Set(keys).size).toBe(keys.length)
    expect(block('November', 1, 'Lower', 'main-move').key).toBe('2026-11-09/lower/main-move')
    const again = parseRoutine(readXlsx(readFileSync(path)))
    expect(again.months.flatMap((m) => m.weeks.map((w) => w.key))).toEqual(routine.months.flatMap((m) => m.weeks.map((w) => w.key)))
  })

  it('opens to the most recent week', () => {
    expect(mostRecentWeek(routine, '2026-12-09')?.key).toBe('2026-12-07')
    expect(mostRecentWeek(routine, '2026-11-20')?.key).toBe('2026-11-16')
  })
})
