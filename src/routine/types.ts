/**
 * Routine data model: routine -> month -> week -> day -> block.
 *
 * Every week, day and block has a stable `key` derived from the sheet's
 * content (week start date, day name, block kind), not from row numbers or
 * import time. Logged results (later phases) are stored separately and
 * keyed by these, so re-importing an updated sheet replaces the routine
 * without losing anything already logged.
 */

/** A piece of cell text with an optional hyperlink. The text is the link label. */
export interface Note {
  text: string
  link?: string
}

export interface Link {
  label: string
  url: string
  /** Which part of the block the link came from. */
  source: 'content' | 'coach' | 'client' | 'extra'
}

export type BlockKind = 'prep' | 'main-move' | 'accessory' | 'condi' | 'other'

export interface Block {
  /** e.g. "2026-11-09/lower/main-move" */
  key: string
  kind: BlockKind
  /** Label as shown in the sheet, trimmed ("Main Move"). */
  label: string
  /** The trainer's text for this day. Empty string when the cell is blank. */
  content: Note
  /** Coach Notes for this day, if any. Kept exactly as written. */
  coachNotes?: Note
  /** Client Notes for this day, if any. */
  clientNotes?: Note
  /** Text from unlabeled rows under this block, in sheet order. */
  extraNotes: Note[]
  /** Every hyperlink attached to this block. */
  links: Link[]
}

export interface Day {
  /** e.g. "2026-11-09/lower" */
  key: string
  /** Column header, trimmed ("Lower"). */
  name: string
  /** Equipment note for this day column, from the top of the tab. */
  equipment?: string
  blocks: Block[]
}

export interface Week {
  /** e.g. "2026-11-09" (the week's start date). */
  key: string
  /** Tab the week came from ("November"). */
  month: string
  /** "Week N" number; inferred from position when the label is blank. */
  number: number
  /** Start date as YYYY-MM-DD, when the sheet has one. */
  startDate?: string
  /** "Video Movement Library" playlist link. */
  playlist?: Note
  days: Day[]
}

export interface Month {
  /** Tab name, trimmed. */
  name: string
  weeks: Week[]
}

export interface Routine {
  /** Schema version of this object, for future migrations. */
  version: 1
  importedAt: string
  sourceFileName: string
  /** Months in chronological order (oldest first), whatever the tab order. */
  months: Month[]
  /** Anything the parser skipped or had to guess about, for debugging. */
  warnings: string[]
}
