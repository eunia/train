/**
 * Minimal, dependency-light .xlsx reader.
 *
 * An .xlsx file is a zip of XML parts. We unzip it with fflate and read the
 * parts with the platform DOMParser, so everything happens in the browser
 * and nothing is uploaded. We only extract what the routine parser needs:
 * sheet names in tab order, cell text (shared strings, rich text, inline
 * strings, numbers), whether a number is a date, and cell hyperlinks.
 */
import { unzipSync, strFromU8 } from 'fflate'

export interface XlsxCell {
  /** 0-based row index */
  row: number
  /** 0-based column index (A = 0) */
  col: number
  /** Cell text exactly as stored (line breaks kept, not trimmed). */
  text: string
  /** Raw numeric value, when the cell is a number. */
  number?: number
  /** ISO date (YYYY-MM-DD) when the cell is a date-formatted number. */
  date?: string
  /** Hyperlink target, when the cell has an external hyperlink. */
  link?: string
}

export interface XlsxSheet {
  name: string
  /** Cells keyed by `${row}:${col}`. Only non-empty or linked cells. */
  cells: Map<string, XlsxCell>
  maxRow: number
  maxCol: number
}

export interface XlsxWorkbook {
  sheets: XlsxSheet[]
}

export class XlsxError extends Error {}

const REL_NS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'

export function cellKey(row: number, col: number): string {
  return `${row}:${col}`
}

export function getCell(sheet: XlsxSheet, row: number, col: number): XlsxCell | undefined {
  return sheet.cells.get(cellKey(row, col))
}

/** "B12" -> { row: 11, col: 1 } */
export function parseRef(ref: string): { row: number; col: number } {
  const m = /^\$?([A-Z]+)\$?(\d+)$/i.exec(ref.trim())
  if (!m) throw new XlsxError(`Bad cell reference: ${ref}`)
  let col = 0
  for (const ch of m[1].toUpperCase()) col = col * 26 + (ch.charCodeAt(0) - 64)
  return { row: Number(m[2]) - 1, col: col - 1 }
}

function parseXml(xml: string): Document {
  const doc = new DOMParser().parseFromString(xml, 'application/xml')
  if (doc.getElementsByTagName('parsererror').length > 0) {
    throw new XlsxError('The file contains malformed XML')
  }
  return doc
}

/** Elements by local name, ignoring namespace prefixes. */
function byName(root: Document | Element, name: string): Element[] {
  // A plain tree walk: getElementsByTagNameNS('*', …) is not supported
  // everywhere (e.g. some test DOMs), and prefixes vary between writers.
  const out: Element[] = []
  const walk = (el: Element) => {
    for (const child of Array.from(el.children)) {
      if (child.localName === name) out.push(child)
      walk(child)
    }
  }
  const start = 'documentElement' in root ? root.documentElement : root
  if (start.localName === name) out.push(start)
  walk(start)
  return out
}

function childByName(el: Element, name: string): Element | undefined {
  return Array.from(el.children).find((c) => c.localName === name)
}

function relId(el: Element): string | null {
  return el.getAttributeNS(REL_NS, 'id') ?? el.getAttribute('r:id')
}

/** Resolve a relationship target relative to the part that owns it. */
function resolvePath(baseDir: string, target: string): string {
  if (target.startsWith('/')) return target.slice(1)
  const parts = (baseDir ? baseDir.split('/') : []).concat(target.split('/'))
  const out: string[] = []
  for (const p of parts) {
    if (p === '..') out.pop()
    else if (p !== '.' && p !== '') out.push(p)
  }
  return out.join('/')
}

function readRels(files: Record<string, Uint8Array>, path: string): Map<string, { target: string; external: boolean }> {
  const rels = new Map<string, { target: string; external: boolean }>()
  const data = files[path]
  if (!data) return rels
  for (const r of byName(parseXml(strFromU8(data)), 'Relationship')) {
    const id = r.getAttribute('Id')
    const target = r.getAttribute('Target')
    if (id && target) rels.set(id, { target, external: r.getAttribute('TargetMode') === 'External' })
  }
  return rels
}

/** Text of a shared-string item or inline string, including rich-text runs. */
function stringItemText(si: Element): string {
  let text = ''
  for (const child of Array.from(si.children)) {
    if (child.localName === 't') text += child.textContent ?? ''
    else if (child.localName === 'r') {
      const t = childByName(child, 't')
      if (t) text += t.textContent ?? ''
    }
    // rPh (phonetic) and phoneticPr are deliberately ignored.
  }
  return text
}

const BUILTIN_DATE_FORMATS = new Set([14, 15, 16, 17, 18, 19, 20, 21, 22, 27, 30, 36, 45, 46, 47, 50, 57])

function isDateFormatCode(code: string): boolean {
  const stripped = code.replace(/"[^"]*"/g, '').replace(/\[[^\]]*\]/g, '').replace(/\\./g, '')
  if (/[dy]/i.test(stripped)) return true
  // "m" alone is minutes in time formats; treat as month only next to date separators.
  return /m/i.test(stripped) && !/[hs]/i.test(stripped) && /[/.-]/.test(stripped)
}

function readDateStyles(files: Record<string, Uint8Array>, path: string | undefined): boolean[] {
  if (!path || !files[path]) return []
  const doc = parseXml(strFromU8(files[path]))
  const custom = new Map<number, string>()
  for (const nf of byName(doc, 'numFmt')) {
    custom.set(Number(nf.getAttribute('numFmtId')), nf.getAttribute('formatCode') ?? '')
  }
  const cellXfs = byName(doc, 'cellXfs')[0]
  if (!cellXfs) return []
  return Array.from(cellXfs.children)
    .filter((x) => x.localName === 'xf')
    .map((xf) => {
      const id = Number(xf.getAttribute('numFmtId') ?? 0)
      if (BUILTIN_DATE_FORMATS.has(id)) return true
      const code = custom.get(id)
      return code ? isDateFormatCode(code) : false
    })
}

/** Excel serial date -> YYYY-MM-DD (time of day ignored). */
export function serialToIsoDate(serial: number, date1904 = false): string {
  const epoch = date1904 ? Date.UTC(1904, 0, 1) : Date.UTC(1899, 11, 30)
  const d = new Date(epoch + Math.floor(serial) * 86_400_000)
  return d.toISOString().slice(0, 10)
}

/** Parse =HYPERLINK("url", "label") formulas, a common alternative to cell links. */
function hyperlinkFormula(formula: string): string | undefined {
  const m = /^\s*HYPERLINK\(\s*"((?:[^"]|"")*)"/i.exec(formula)
  return m ? m[1].replace(/""/g, '"') : undefined
}

export function readXlsx(data: ArrayBuffer | Uint8Array): XlsxWorkbook {
  let files: Record<string, Uint8Array>
  try {
    files = unzipSync(data instanceof Uint8Array ? data : new Uint8Array(data))
  } catch {
    throw new XlsxError('This is not a valid .xlsx file')
  }
  const workbookPath = 'xl/workbook.xml'
  if (!files[workbookPath]) throw new XlsxError('This is not a valid .xlsx file (no workbook)')

  const workbookDoc = parseXml(strFromU8(files[workbookPath]))
  const date1904 = byName(workbookDoc, 'workbookPr')[0]?.getAttribute('date1904') === '1'
  const wbRels = readRels(files, 'xl/_rels/workbook.xml.rels')

  let sharedStringsPath: string | undefined
  let stylesPath: string | undefined
  for (const [, rel] of wbRels) {
    if (rel.target.endsWith('sharedStrings.xml')) sharedStringsPath = resolvePath('xl', rel.target)
    if (rel.target.endsWith('styles.xml')) stylesPath = resolvePath('xl', rel.target)
  }

  const sharedStrings: string[] = []
  if (sharedStringsPath && files[sharedStringsPath]) {
    const sst = parseXml(strFromU8(files[sharedStringsPath]))
    for (const si of byName(sst, 'si')) sharedStrings.push(stringItemText(si))
  }
  const dateStyles = readDateStyles(files, stylesPath)

  const sheets: XlsxSheet[] = []
  for (const sheetEl of byName(workbookDoc, 'sheet')) {
    const name = sheetEl.getAttribute('name') ?? `Sheet${sheets.length + 1}`
    const rel = wbRels.get(relId(sheetEl) ?? '')
    if (!rel) continue
    const sheetPath = resolvePath('xl', rel.target)
    if (!files[sheetPath]) continue
    sheets.push(readSheet(files, sheetPath, name, sharedStrings, dateStyles, date1904))
  }
  return { sheets }
}

function readSheet(
  files: Record<string, Uint8Array>,
  path: string,
  name: string,
  sharedStrings: string[],
  dateStyles: boolean[],
  date1904: boolean,
): XlsxSheet {
  const doc = parseXml(strFromU8(files[path]))
  const cells = new Map<string, XlsxCell>()
  let maxRow = -1
  let maxCol = -1

  const put = (cell: XlsxCell) => {
    cells.set(cellKey(cell.row, cell.col), cell)
    maxRow = Math.max(maxRow, cell.row)
    maxCol = Math.max(maxCol, cell.col)
  }

  for (const c of byName(doc, 'c')) {
    const ref = c.getAttribute('r')
    if (!ref) continue
    const { row, col } = parseRef(ref)
    const type = c.getAttribute('t') ?? 'n'
    const v = childByName(c, 'v')?.textContent ?? null
    const f = childByName(c, 'f')?.textContent ?? null
    const cell: XlsxCell = { row, col, text: '' }

    if (type === 's' && v !== null) cell.text = sharedStrings[Number(v)] ?? ''
    else if (type === 'inlineStr') {
      const is = childByName(c, 'is')
      cell.text = is ? stringItemText(is) : ''
    } else if (type === 'str' || type === 'e') cell.text = v ?? ''
    else if (type === 'b') cell.text = v === '1' ? 'TRUE' : 'FALSE'
    else if (type === 'd' && v) {
      cell.text = v
      cell.date = v.slice(0, 10)
    } else if (v !== null) {
      const num = Number(v)
      cell.number = num
      const style = Number(c.getAttribute('s') ?? 0)
      if (dateStyles[style] && Number.isFinite(num)) {
        cell.date = serialToIsoDate(num, date1904)
        cell.text = cell.date
      } else cell.text = v
    }

    if (f) {
      const link = hyperlinkFormula(f)
      if (link) cell.link = link
    }
    if (cell.text !== '' || cell.link) put(cell)
  }

  // Cell hyperlinks live in <hyperlinks>, pointing at the sheet's rels.
  const slash = path.lastIndexOf('/')
  const sheetDir = path.slice(0, slash)
  const relsPath = `${sheetDir}/_rels/${path.slice(slash + 1)}.rels`
  const rels = readRels(files, relsPath)
  for (const h of byName(doc, 'hyperlink')) {
    const ref = h.getAttribute('ref')
    const rel = rels.get(relId(h) ?? '')
    if (!ref || !rel || !rel.external) continue // internal "location" links are not useful here
    const [start, end = start] = ref.split(':')
    const a = parseRef(start)
    const b = parseRef(end)
    for (let r = a.row; r <= b.row; r++) {
      for (let col = a.col; col <= b.col; col++) {
        const existing = cells.get(cellKey(r, col))
        if (existing) existing.link = rel.target
        else put({ row: r, col, text: '', link: rel.target })
      }
    }
  }

  return { name, cells, maxRow, maxCol }
}
