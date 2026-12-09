/**
 * Turn a trainer's workbook into a Routine.
 *
 * Expected layout of each tab (one tab per month):
 *
 *   (top rows)   [blank]      | equipment for day 1 | equipment for day 2
 *   week start   2026-11-09   | Video Movement Library (link)
 *   header       Week N/blank | Lower               | Upper
 *   block        Prep         | text                | text
 *                Coach Notes  | text (maybe linked) | ...
 *                Client Notes | ...
 *                (unlabeled)  | extra text -> attached to the block above
 *                Main Move / Accessory / Condi, same pattern
 *   (blank rows, then the next week start)
 *
 * Labels are matched trimmed and case-insensitively. Missing or empty
 * notes rows are fine. Text is kept as written (see cleanText).
 */
import { getCell, type XlsxCell, type XlsxSheet, type XlsxWorkbook } from '../xlsx/readXlsx'
import { cleanText, normalizeLabel, slug } from './text'
import type { Block, BlockKind, Day, Link, Month, Note, Routine, Week } from './types'

const BLOCK_LABELS: Record<string, BlockKind> = {
  prep: 'prep',
  'main move': 'main-move',
  main: 'main-move',
  accessory: 'accessory',
  accessories: 'accessory',
  condi: 'condi',
  conditioning: 'condi',
}
const COACH_LABELS = new Set(['coach notes', 'coach note', 'coach'])
const CLIENT_LABELS = new Set(['client notes', 'client note', 'client'])

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})/
const US_DATE = /^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/

export class RoutineParseError extends Error {}

export interface ParseOptions {
  fileName?: string
  now?: Date
}

export function parseRoutine(workbook: XlsxWorkbook, options: ParseOptions = {}): Routine {
  const warnings: string[] = []
  const usedWeekKeys = new Set<string>()
  const months: Month[] = []

  for (const sheet of workbook.sheets) {
    const month = parseMonth(sheet, usedWeekKeys, warnings)
    if (month.weeks.length) months.push(month)
    else warnings.push(`Tab "${sheet.name}": no weeks found, skipped`)
  }
  if (!months.length) {
    throw new RoutineParseError(
      'No weeks found. Each week should start with a date in column A and a "Video Movement Library" link in column B.',
    )
  }

  // Tabs are often newest-first; order months by their first dated week.
  const firstDate = (m: Month) => m.weeks.find((w) => w.startDate)?.startDate ?? '9999'
  const indexed = months.map((m, i) => ({ m, i }))
  indexed.sort((a, b) => firstDate(a.m).localeCompare(firstDate(b.m)) || a.i - b.i)

  return {
    version: 1,
    importedAt: (options.now ?? new Date()).toISOString(),
    sourceFileName: options.fileName ?? '',
    months: indexed.map((x) => x.m),
    warnings,
  }
}

function text(cell: XlsxCell | undefined): string {
  return cell ? cleanText(cell.text) : ''
}

function toNote(cell: XlsxCell | undefined): Note | undefined {
  if (!cell) return undefined
  const t = cleanText(cell.text)
  if (!t && !cell.link) return undefined
  const note: Note = { text: t || cell.link! }
  if (cell.link) note.link = cell.link
  return note
}

function cellDate(cell: XlsxCell | undefined): string | undefined {
  if (!cell) return undefined
  if (cell.date) return cell.date
  const t = cell.text.trim()
  const iso = ISO_DATE.exec(t)
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`
  const us = US_DATE.exec(t)
  if (us) {
    const year = us[3].length === 2 ? `20${us[3]}` : us[3]
    return `${year}-${us[1].padStart(2, '0')}-${us[2].padStart(2, '0')}`
  }
  return undefined
}

function isWeekStart(sheet: XlsxSheet, row: number): boolean {
  if (cellDate(getCell(sheet, row, 0))) return true
  return /video movement library/i.test(getCell(sheet, row, 1)?.text ?? '')
}

function rowHasContent(sheet: XlsxSheet, row: number): boolean {
  for (let c = 0; c <= sheet.maxCol; c++) {
    const cell = getCell(sheet, row, c)
    if (cell && (cell.text.trim() || cell.link)) return true
  }
  return false
}

function parseMonth(sheet: XlsxSheet, usedWeekKeys: Set<string>, warnings: string[]): Month {
  const monthName = sheet.name.trim()
  const starts: number[] = []
  for (let r = 0; r <= sheet.maxRow; r++) if (isWeekStart(sheet, r)) starts.push(r)

  // Equipment notes: any text in day columns above the first week.
  const equipment = new Map<number, string>()
  const firstStart = starts[0] ?? sheet.maxRow + 1
  for (let r = 0; r < firstStart; r++) {
    for (let c = 1; c <= sheet.maxCol; c++) {
      const t = text(getCell(sheet, r, c))
      if (t) equipment.set(c, equipment.has(c) ? `${equipment.get(c)}\n${t}` : t)
    }
  }

  const weeks: Week[] = []
  let previousDayCols: { col: number; name: string }[] = []

  starts.forEach((startRow, i) => {
    const endRow = (starts[i + 1] ?? sheet.maxRow + 1) - 1
    const headerRow = startRow + 1
    const startDate = cellDate(getCell(sheet, startRow, 0))
    const playlist = toNote(getCell(sheet, startRow, 1))
    const where = `Tab "${monthName}" row ${startRow + 1}`

    // Header row: "Week N" (or blank) in A, day names across.
    const headerLabel = normalizeLabel(getCell(sheet, headerRow, 0)?.text)
    let firstBlockRow = headerRow + 1
    let dayCols: { col: number; name: string }[] = []
    if (BLOCK_LABELS[headerLabel] === undefined) {
      for (let c = 1; c <= sheet.maxCol; c++) {
        const name = text(getCell(sheet, headerRow, c))
        if (name) dayCols.push({ col: c, name })
      }
    } else {
      firstBlockRow = headerRow // header row missing; blocks start right away
    }
    if (!dayCols.length) {
      dayCols = previousDayCols
      warnings.push(`${where}: no day names found, reused the previous week's days`)
    }
    previousDayCols = dayCols

    const weekMatch = /week\s*(\d+)/i.exec(headerLabel)
    const number = weekMatch ? Number(weekMatch[1]) : weeks.length + 1
    if (!weekMatch) warnings.push(`${where}: no "Week N" label, assumed Week ${number}`)
    if (!startDate) warnings.push(`${where}: no start date found`)

    let weekKey = startDate ?? `${slug(monthName)}-week-${number}`
    for (let n = 2; usedWeekKeys.has(weekKey); n++) weekKey = `${startDate ?? slug(monthName)}-${n}`
    usedWeekKeys.add(weekKey)

    const usedDayKeys = new Set<string>()
    const days: Day[] = dayCols.map(({ col, name }) => {
      let key = `${weekKey}/${slug(name)}`
      for (let n = 2; usedDayKeys.has(key); n++) key = `${weekKey}/${slug(name)}-${n}`
      usedDayKeys.add(key)
      const day: Day = { key, name, blocks: [] }
      const eq = equipment.get(col)
      if (eq) day.equipment = eq
      return day
    })

    // Walk the block rows. `current` is the index of the current block,
    // the same in every day column.
    let current = -1
    const usedBlockKeys = new Set<string>()
    for (let r = firstBlockRow; r <= endRow; r++) {
      const rawLabel = getCell(sheet, r, 0)?.text ?? ''
      const label = normalizeLabel(rawLabel)

      if (label && !COACH_LABELS.has(label) && !CLIENT_LABELS.has(label)) {
        const kind = BLOCK_LABELS[label] ?? 'other'
        if (kind === 'other') warnings.push(`Tab "${monthName}" row ${r + 1}: unknown block "${rawLabel.trim()}"`)
        const keyPart = kind === 'other' ? slug(label) : kind
        let blockSuffix = keyPart
        for (let n = 2; usedBlockKeys.has(blockSuffix); n++) blockSuffix = `${keyPart}-${n}`
        usedBlockKeys.add(blockSuffix)

        current++
        dayCols.forEach(({ col }, d) => {
          const content = toNote(getCell(sheet, r, col)) ?? { text: '' }
          days[d].blocks.push({
            key: `${days[d].key}/${blockSuffix}`,
            kind,
            label: rawLabel.trim().replace(/\s+/g, ' '),
            content,
            extraNotes: [],
            links: [],
          })
        })
        continue
      }

      if (!rowHasContent(sheet, r)) continue
      if (current < 0) {
        warnings.push(`Tab "${monthName}" row ${r + 1}: text before the first block, skipped`)
        continue
      }

      dayCols.forEach(({ col }, d) => {
        const note = toNote(getCell(sheet, r, col))
        if (!note) return
        const block = days[d].blocks[current]
        if (COACH_LABELS.has(label)) block.coachNotes = merge(block.coachNotes, note, block, 'coach')
        else if (CLIENT_LABELS.has(label)) block.clientNotes = merge(block.clientNotes, note, block, 'client')
        else block.extraNotes.push(note)
      })
    }

    for (const day of days) for (const block of day.blocks) block.links = collectLinks(block, block.links)

    weeks.push({
      key: weekKey,
      month: monthName,
      number,
      ...(startDate ? { startDate } : {}),
      ...(playlist ? { playlist } : {}),
      days,
    })
  })

  return { name: monthName, weeks }
}

/**
 * A second Coach/Client Notes row for the same block: join the text.
 * Only one link fits on a Note, so a second link is kept in `stash`
 * (the block's link list) instead.
 */
function merge(existing: Note | undefined, next: Note, block: Block, source: Link['source']): Note {
  if (!existing) return next
  if (next.link) {
    if (!existing.link) return { text: `${existing.text}\n${next.text}`, link: next.link }
    block.links.push({ label: next.text, url: next.link, source })
  }
  return { ...existing, text: `${existing.text}\n${next.text}` }
}

function collectLinks(block: Block, stashed: Link[]): Link[] {
  const links: Link[] = []
  const add = (note: Note | undefined, source: Link['source']) => {
    if (note?.link) links.push({ label: note.text, url: note.link, source })
  }
  add(block.content, 'content')
  add(block.coachNotes, 'coach')
  add(block.clientNotes, 'client')
  block.extraNotes.forEach((n) => add(n, 'extra'))
  return links.concat(stashed)
}
