/**
 * Build a small .xlsx in memory for tests (inline strings, hyperlinks,
 * date-formatted numbers). Generic, made-up content only.
 */
import { strToU8, zipSync } from 'fflate'

export type TestCell = string | { text: string; link: string } | { date: string } | null
export interface TestSheet {
  name: string
  rows: TestCell[][]
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const colName = (c: number) => {
  let s = ''
  for (c += 1; c > 0; c = Math.floor((c - 1) / 26)) s = String.fromCharCode(65 + ((c - 1) % 26)) + s
  return s
}
const serial = (iso: string) => (Date.parse(`${iso}T00:00:00Z`) - Date.UTC(1899, 11, 30)) / 86_400_000

export function buildXlsx(sheets: TestSheet[]): Uint8Array {
  const files: Record<string, Uint8Array> = {}
  const ns = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"'
  const relNs = 'xmlns="http://schemas.openxmlformats.org/package/2006/relationships"'
  const relType = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'

  files['xl/workbook.xml'] = strToU8(
    `<?xml version="1.0"?><workbook ${ns}><sheets>${sheets
      .map((s, i) => `<sheet name="${esc(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`)
      .join('')}</sheets></workbook>`,
  )
  files['xl/_rels/workbook.xml.rels'] = strToU8(
    `<?xml version="1.0"?><Relationships ${relNs}>${sheets
      .map((_, i) => `<Relationship Id="rId${i + 1}" Type="${relType}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`)
      .join('')}<Relationship Id="rIdS" Type="${relType}/styles" Target="styles.xml"/></Relationships>`,
  )
  files['xl/styles.xml'] = strToU8(
    `<?xml version="1.0"?><styleSheet ${ns}><numFmts count="1"><numFmt numFmtId="164" formatCode="m/d/yy"/></numFmts><cellXfs count="2"><xf numFmtId="0"/><xf numFmtId="164"/></cellXfs></styleSheet>`,
  )

  sheets.forEach((sheet, i) => {
    const links: string[] = []
    const rels: string[] = []
    const rowsXml = sheet.rows
      .map((row, r) => {
        const cells = row
          .map((cell, c) => {
            if (cell === null || cell === undefined) return ''
            const ref = `${colName(c)}${r + 1}`
            if (typeof cell === 'object' && 'date' in cell) return `<c r="${ref}" s="1"><v>${serial(cell.date)}</v></c>`
            const text = typeof cell === 'string' ? cell : cell.text
            if (typeof cell === 'object' && 'link' in cell) {
              const id = `rIdL${links.length + 1}`
              links.push(`<hyperlink ref="${ref}" r:id="${id}"/>`)
              rels.push(`<Relationship Id="${id}" Type="${relType}/hyperlink" Target="${esc(cell.link)}" TargetMode="External"/>`)
            }
            return `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${esc(text)}</t></is></c>`
          })
          .join('')
        return `<row r="${r + 1}">${cells}</row>`
      })
      .join('')
    files[`xl/worksheets/sheet${i + 1}.xml`] = strToU8(
      `<?xml version="1.0"?><worksheet ${ns}><sheetData>${rowsXml}</sheetData>${
        links.length ? `<hyperlinks>${links.join('')}</hyperlinks>` : ''
      }</worksheet>`,
    )
    if (rels.length) {
      files[`xl/worksheets/_rels/sheet${i + 1}.xml.rels`] = strToU8(
        `<?xml version="1.0"?><Relationships ${relNs}>${rels.join('')}</Relationships>`,
      )
    }
  })
  return zipSync(files)
}
