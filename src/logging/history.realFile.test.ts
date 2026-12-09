/**
 * "Last time" lookup against the real trainer workbook (not in git; see
 * parseRoutine.realFile.test.ts). Expected results are read from the
 * workbook's own cells so no personal results are written here.
 */
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { parseRoutine } from '../routine/parseRoutine'
import type { Routine } from '../routine/types'
import { cleanText } from '../routine/text'
import { getCell, readXlsx, type XlsxWorkbook } from '../xlsx/readXlsx'
import { buildHistory, findLastTime, snapshotBlock } from './history'
import { makeLog } from '../test/makeLog'
import type { BlockLog } from './types'

const path = process.env.TRAIN_ROUTINE_XLSX ?? resolve(process.cwd(), 'test-fixtures/routine.xlsx')
const available = existsSync(path)

describe.skipIf(!available)('last time (real workbook)', () => {
  let wb: XlsxWorkbook
  let routine: Routine
  if (available) {
    wb = readXlsx(readFileSync(path))
    routine = parseRoutine(wb)
  }
  const raw = (sheet: string, ref: string) =>
    cleanText(getCell(wb.sheets.find((s) => s.name === sheet)!, Number(ref.slice(1)) - 1, ref.charCodeAt(0) - 65)!.text)
  const find = (month: string, n: number, dayName: string, kind: string) => {
    const week = routine.months.find((m) => m.name === month)!.weeks.find((w) => w.number === n)!
    const day = week.days.find((d) => d.name === dayName)!
    const block = day.blocks.find((b) => b.kind === kind)!
    return { week, day, block, current: { ...snapshotBlock(week, day, block), blockKey: block.key } }
  }
  const lastTime = (month: string, n: number, dayName: string, kind: string, logs: BlockLog[] = []) =>
    findLastTime(find(month, n, dayName, kind).current, buildHistory(routine, logs))

  it('Nov week 3 Lower Main Move (Reverse Lunges) -> Nov week 1 client notes', () => {
    const lt = lastTime('November', 3, 'Lower', 'main-move')!
    expect(lt.similar).toBe(false)
    expect(lt.matchName).toBe('Dual DB Reverse Lunges')
    expect(lt.entry).toMatchObject({ blockKey: '2026-11-09/lower/main-move', date: '2026-11-09', source: 'sheet' })
    expect(lt.entry.text).toBe(raw('November', 'B8'))
  })

  it('matches by name, not position: Dec 7 Lower Main Move (RDLs) -> Nov 16, not Nov 30', () => {
    const lt = lastTime('November', 4, 'Lower', 'main-move')!
    expect(lt.similar).toBe(false)
    expect(lt.entry.blockKey).toBe('2026-11-16/lower/main-move')
    expect(lt.entry.text).toBe(raw('November', 'B22'))
  })

  it('skips weeks with nothing recorded and finds the latest one with a result', () => {
    // Oct week 4 Upper Main Move (Alt DB Bench Press) -> Oct week 2, same exercise
    const lt = lastTime('October', 4, 'Upper', 'main-move')!
    expect(lt.entry.blockKey).toBe('2026-10-19/upper/main-move')
    expect(lt.entry.text).toBe(raw('October', 'C24'))
  })

  it('uses numbers-only Coach Notes as history', () => {
    const lt = lastTime('November', 4, 'Upper', 'accessory')!
    expect(lt.similar).toBe(false)
    expect(lt.entry).toMatchObject({ blockKey: '2026-11-16/upper/accessory', source: 'coach-notes' })
    expect(lt.entry.text).toBe(raw('November', 'C24'))
  })

  it('ignores Coach Notes that are not just numbers', () => {
    const history = buildHistory(routine, [])
    for (const key of ['2026-10-26/upper/accessory', '2026-11-02/upper/condi', '2026-09-08/upper/condi']) {
      expect(history.find((h) => h.blockKey === key)).toBeUndefined()
    }
  })

  it('includes the unlabeled row under Client Notes', () => {
    const h = buildHistory(routine, []).find((x) => x.blockKey === '2026-08-24/lower/condi')!
    expect(h.text).toBe(`${raw('September', 'B15')}\n${raw('September', 'B16')}`)
  })

  it('falls back to the closest match, labelled similar', () => {
    const lt = lastTime('November', 4, 'Lower', 'condi')! // Hang DB Squat Cleans: never done before
    expect(lt.similar).toBe(true)
    expect(lt.matchName).toBe('DB Hang Cleans')
    const lt2 = lastTime('October', 1, 'Lower', 'main-move')! // Eccentric Goblet Squats
    expect(lt2.similar).toBe(true)
    expect(lt2.matchName).toBe('Goblet Squats')
  })

  it('has no "last time" for Prep or for a first-ever exercise', () => {
    expect(lastTime('November', 3, 'Lower', 'prep')).toBeUndefined()
    expect(lastTime('November', 1, 'Lower', 'main-move')).toBeUndefined()
  })

  it('prefers an in-app log over the sheet for the same block', () => {
    const { week, day, block } = find('November', 1, 'Lower', 'main-move')
    const log = makeLog({
      blockKey: block.key,
      date: '2026-11-10',
      sets: [{ weight: '1', unit: 'lb', reps: '' }, { weight: '2', unit: 'lb', reps: '' }],
      block: snapshotBlock(week, day, block),
    })
    const lt = lastTime('November', 3, 'Lower', 'main-move', [log])!
    expect(lt.entry).toMatchObject({ source: 'log', text: '1, 2', date: '2026-11-10' })
  })

  it('a log keeps working after its block leaves the sheet', () => {
    const { week, day, block } = find('November', 1, 'Lower', 'main-move')
    const orphan = makeLog({
      blockKey: 'no-longer-in-sheet',
      date: '2026-11-11',
      sets: [{ weight: '3', unit: 'lb', reps: '' }],
      block: { ...snapshotBlock(week, day, block), weekStartDate: '2026-11-23', weekKey: '2026-11-23' },
    })
    const lt = lastTime('November', 3, 'Lower', 'main-move', [orphan])!
    expect(lt.entry).toMatchObject({ blockKey: 'no-longer-in-sheet', text: '3' })
  })
})
