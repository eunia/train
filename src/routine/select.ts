import type { Day, Routine, Week } from './types'

/** All weeks, oldest first. */
export function allWeeks(routine: Routine): Week[] {
  return routine.months.flatMap((m) => m.weeks)
}

/**
 * The week to open by default: the latest week that has started by
 * `today` (YYYY-MM-DD), or the last week if none has a date that early.
 */
export function mostRecentWeek(routine: Routine, today: string): Week | undefined {
  const weeks = allWeeks(routine)
  const started = weeks.filter((w) => w.startDate && w.startDate <= today)
  return started.length ? started.reduce((a, b) => (b.startDate! >= a.startDate! ? b : a)) : weeks[weeks.length - 1]
}

export function findWeek(routine: Routine, key: string | undefined): Week | undefined {
  return key ? allWeeks(routine).find((w) => w.key === key) : undefined
}

/** Find a day by name (case-insensitive), falling back to the first day. */
export function findDay(week: Week, name: string | undefined): Day | undefined {
  const lower = name?.toLowerCase()
  return week.days.find((d) => d.name.toLowerCase() === lower) ?? week.days[0]
}

export function localIsoDate(d = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}
