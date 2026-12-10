/**
 * Exercise names from the trainer's block text, normalised for matching
 * the same exercise across weeks ("6 Dual DB Reverse Lunges (ea)" and
 * "5 dual db reverse lunges" are both "reverse lunge").
 */

export interface Exercise {
  /** As written, minus the rep count/time prefix: "Dual DB Reverse Lunges". */
  display: string
  /** Normalised key for matching: "reverse lunge". */
  key: string
}

/** Lines that describe the format, not an exercise. */
const HEADER_PATTERNS = [
  /^every\b/i,
  /^e\d+mom\b/i,
  /^emom\b/i,
  /^amrap\s*\d*\s*$/i,
  /^\d+(\s*-\s*\d+)?\s*rounds?\b/i,
  /^complete the following/i,
  /\bfor time\b/i,
  /^[\d\s-]+$/, // "18 - 14 - 10"
  /^\d*:\d+\s*on\b/i, // "2:00 on/ 1:00 off"
  /^rn?d\b/i,
  /^\*/, // footnote
  /:$/,
]

/**
 * Quantity at the start of an exercise line: "5 ", "+ :30 ", "1:00 ",
 * "250m ", "15 Cal ", "2 X ", "Min 1: 5 ", "Max ", "Max Meter ".
 */
const QUANTITY =
  /^\+?\s*(?:min\s*\d+\s*:\s*)?(?:(?:(?:\d*:\d{2}|\d+(?:\.\d+)?)(?:\s*-\s*(?:\d*:\d{2}|\d+(?:\.\d+)?))?)\s*(?:m\b|cal\b|sec\b|s\b|x\b)?\s*(?:x\s+)?(?:cal\s+)?|max\s+(?:meter\s+|cal\s+)?)/i

/** Words that change the setup, not the exercise. */
const IGNORED_WORDS = new Set([
  'db', 'dbs', 'dual', 'kb', 'kbs', 'dumbbell', 'dumbbells', 'kettlebell', 'alt', 'alternating', 'ea', 'each',
  'a', 'the', 'and',
])

export function isHeader(line: string): boolean {
  return HEADER_PATTERNS.some((p) => p.test(line))
}

/** Cut trailing detail: "(ea)", "w/ a :10 rest", " - Side, Side", "/ glute bridge raises". */
function stripDetail(name: string): string {
  const cut = name.search(/\(|\s+w\/|\s+with\s|\s+in remaining|\s+-\s|:|,|\*|\s\/\s|\s+on\s+(?:box|bench)/i)
  return (cut >= 0 ? name.slice(0, cut) : name).trim()
}

const SYNONYMS: Record<string, string> = { oh: 'overhead', ohp: 'overhead press', bw: 'bodyweight' }

function singular(word: string): string {
  if (word.length > 4 && /(?:ch|sh|x|ss)es$/.test(word)) return word.slice(0, -2) // snatches, presses
  if (word.length >= 3 && word.endsWith('s') && !/(?:ss|us|is)$/.test(word)) return word.slice(0, -1)
  return word
}

/** Normalise an exercise name for matching. */
export function normalizeExerciseName(name: string): string {
  const m = QUANTITY.exec(name.trim())
  const withoutCount = m && m[0].trim() && name.trim().length > m[0].length ? name.trim().slice(m[0].length) : name
  return stripDetail(withoutCount)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .split(' ')
    .filter((w) => w && !IGNORED_WORDS.has(w))
    .map((w) => SYNONYMS[w] ?? singular(w))
    .join(' ')
}

/** Exercises in a block's text, in order. Lines with a quantity first; if none, the first plain line. */
export function extractExercises(text: string): Exercise[] {
  const lines = text
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l && !/^(?:-\s*){3,}$/.test(l))
  const out: Exercise[] = []
  const seen = new Set<string>()
  const add = (raw: string) => {
    const display = stripDetail(raw)
    const key = normalizeExerciseName(raw)
    if (key && !seen.has(key)) {
      seen.add(key)
      out.push({ display, key })
    }
  }
  for (const line of lines) {
    if (isHeader(line)) continue
    const m = QUANTITY.exec(line)
    if (m && m[0].trim() && line.length > m[0].length) add(line.slice(m[0].length))
  }
  if (!out.length) {
    const plain = lines.find((l) => !isHeader(l))
    if (plain) add(plain)
  }
  return out
}

/** The line of a block's text for an exercise, as written: "8 Dual DB RDLs". */
export function exerciseLine(text: string, key: string): string | undefined {
  return text
    .split('\n')
    .map((l) => l.trim())
    .find((l) => l && !isHeader(l) && normalizeExerciseName(l) === key)
}

function tokens(key: string): Set<string> {
  return new Set(key.split(' ').filter(Boolean))
}

function jaccard<T>(a: Set<T>, b: Set<T>): number {
  if (!a.size && !b.size) return 0
  let inter = 0
  for (const x of a) if (b.has(x)) inter++
  return inter / (a.size + b.size - inter)
}

/** 0..1 similarity between two exercise keys, by shared words. */
export function nameSimilarity(a: string, b: string): number {
  return jaccard(tokens(a), tokens(b))
}

/** 0..1 overlap between two blocks' exercise lists. */
export function setSimilarity(a: string[], b: string[]): number {
  return jaccard(new Set(a), new Set(b))
}
