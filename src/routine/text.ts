/**
 * Clean cell text without changing what the trainer wrote:
 * normalise line endings, drop blank lines at the start and end
 * (cells often end with "\n\n\n   "), and keep every inner line break
 * and leading indent.
 */
export function cleanText(raw: string): string {
  const lines = raw.replace(/\r\n?/g, '\n').split('\n')
  while (lines.length && lines[lines.length - 1].trim() === '') lines.pop()
  while (lines.length && lines[0].trim() === '') lines.shift()
  return lines.map((l) => l.replace(/\s+$/, '')).join('\n')
}

/** Normalise a row/column label for matching: trim, lowercase, single spaces. */
export function normalizeLabel(raw: string | undefined): string {
  return (raw ?? '').trim().replace(/\s+/g, ' ').toLowerCase()
}

/** A line like "- - - - - -" or "------" that the trainer uses as a divider. */
export function isDividerLine(line: string): boolean {
  return /^\s*(?:-\s*){3,}$/.test(line)
}

export type TextPart = { type: 'text'; text: string } | { type: 'divider' }

/** Split text into runs of lines and dividers, for rendering. */
export function splitDividers(text: string): TextPart[] {
  const parts: TextPart[] = []
  let buf: string[] = []
  const flush = () => {
    if (buf.length) parts.push({ type: 'text', text: buf.join('\n') })
    buf = []
  }
  for (const line of text.split('\n')) {
    if (isDividerLine(line)) {
      flush()
      parts.push({ type: 'divider' })
    } else buf.push(line)
  }
  flush()
  return parts
}

export function slug(s: string): string {
  return (
    s
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'x'
  )
}
