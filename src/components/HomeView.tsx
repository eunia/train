import { useMemo, useState } from 'react'
import { copyText } from '../logging/clipboard'
import { formatWorkoutForSheet, logHasContent } from '../logging/format'
import { useLogs } from '../logging/logsContext'
import { formatDate } from '../routine/format'
import { DayIcon } from '../home/DayIcon'
import { quoteFor } from '../home/quotes'
import { WinterScene } from '../home/WinterScene'
import type { Day, Routine, Week } from '../routine/types'
import { SettingsSheet } from './SettingsSheet'
import { showToast } from './toast'
import { WeekPicker } from './WeekPicker'

interface Props {
  routine: Routine
  week: Week
  onPickWeek: (week: Week) => void
  onStart: (day: Day) => void
  onImported: (routine: Routine) => Promise<void>
}

/** "I just got to the gym": pick the week and the day. Everything that isn't the workout lives here. */
export function HomeView({ routine, week, onPickWeek, onStart, onImported }: Props) {
  const [pickerOpen, setPickerOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const { logs } = useLogs()
  const quote = useMemo(() => quoteFor(), [])

  /** Latest date anything in the day was logged, if any. */
  const loggedOn = (day: Day) =>
    day.blocks
      .map((b) => logs.get(b.key))
      .filter((l) => logHasContent(l))
      .map((l) => l!.date)
      .sort()
      .pop()

  const copyDay = async (day: Day) => {
    const title = `${day.name} · ${week.month} Week ${week.number}${week.startDate ? ` (${formatDate(week.startDate)})` : ''}`
    const text = formatWorkoutForSheet(
      title,
      day.blocks.map((b) => ({ label: b.label, log: logs.get(b.key) })),
    )
    if (!text) return showToast('Nothing logged for this day yet')
    showToast((await copyText(text)) ? `${day.name} copied` : 'Could not copy')
  }

  const logged = week.days.filter((d) => loggedOn(d))

  return (
    <main className="home">
      <WinterScene />
      <header className="home-top">
        <button type="button" className="home-week" onClick={() => setPickerOpen(true)} aria-haspopup="dialog">
          {week.month} · Week {week.number}
          {week.startDate && <span className="muted"> · {formatDate(week.startDate)}</span>} ▾
        </button>
        <button type="button" className="icon-btn" onClick={() => setSettingsOpen(true)} aria-label="Settings" aria-haspopup="dialog">
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
          </svg>
        </button>
      </header>

      <div className="home-center">
        <blockquote className="home-quote">{quote}</blockquote>

        <div className="home-days">
          {week.days.map((d) => {
            const done = loggedOn(d)
            return (
              <button key={d.key} type="button" className="home-day" onClick={() => onStart(d)}>
                <DayIcon name={d.name} />
                <span className="home-day-name">{d.name}</span>
                {done && <span className="home-day-sub">✓ Logged {formatDate(done)}</span>}
              </button>
            )
          })}
        </div>
      </div>

      {logged.length > 0 && (
        <div className="home-links">
          {logged.map((d) => (
            <button key={d.key} type="button" className="home-link" onClick={() => copyDay(d)}>
              Copy {d.name} log
            </button>
          ))}
        </div>
      )}

      {pickerOpen && (
        <WeekPicker
          routine={routine}
          current={week}
          onClose={() => setPickerOpen(false)}
          onImported={async (r) => {
            setPickerOpen(false)
            await onImported(r)
          }}
          onPick={(w) => {
            onPickWeek(w)
            setPickerOpen(false)
          }}
        />
      )}
      {settingsOpen && (
        <SettingsSheet
          routine={routine}
          onImported={async (r) => {
            setSettingsOpen(false)
            await onImported(r)
          }}
          onClose={() => setSettingsOpen(false)}
        />
      )}
    </main>
  )
}
