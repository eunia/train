import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { copyText } from '../logging/clipboard'
import { formatWorkoutForSheet } from '../logging/format'
import { useLogs } from '../logging/logsContext'
import { findDay, findWeek, localIsoDate, mostRecentWeek } from '../routine/select'
import type { Routine, Week } from '../routine/types'
import { loadViewState, saveViewState } from '../storage/viewState'
import { BlockCard } from './BlockCard'
import { SettingsSheet } from './SettingsSheet'
import { Toast } from './Toast'
import { showToast } from './toast'
import { formatDate } from '../routine/format'
import { WeekPicker } from './WeekPicker'

interface Props {
  routine: Routine
  onImported: (routine: Routine) => Promise<void>
}

function initialView(routine: Routine) {
  const saved = loadViewState()
  const week = findWeek(routine, saved.weekKey) ?? mostRecentWeek(routine, localIsoDate())!
  const day = findDay(week, saved.dayName)
  const blockIndex = saved.weekKey === week.key && day?.name === saved.dayName ? (saved.blockIndex ?? 0) : 0
  return { weekKey: week.key, dayName: day?.name, blockIndex }
}

export function WorkoutView({ routine, onImported }: Props) {
  const [view, setView] = useState(() => initialView(routine))
  const [pickerOpen, setPickerOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const { logs } = useLogs()
  const track = useRef<HTMLDivElement>(null)

  const week: Week = findWeek(routine, view.weekKey) ?? mostRecentWeek(routine, localIsoDate())!
  const day = findDay(week, view.dayName)
  const blocks = useMemo(() => day?.blocks ?? [], [day])
  const blockIndex = Math.min(view.blockIndex, Math.max(blocks.length - 1, 0))

  useEffect(() => saveViewState({ weekKey: week.key, dayName: day?.name, blockIndex }), [week.key, day?.name, blockIndex])

  // Jump to the remembered card when the week/day changes (and on first paint).
  useLayoutEffect(() => {
    const el = track.current
    if (el) el.scrollLeft = blockIndex * el.clientWidth
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only on week/day change
  }, [week.key, day?.key])

  const onScroll = useCallback(() => {
    const el = track.current
    if (!el || !el.clientWidth) return
    const i = Math.round(el.scrollLeft / el.clientWidth)
    setView((v) => (v.blockIndex === i ? v : { ...v, blockIndex: i }))
  }, [])

  const goTo = (i: number) => track.current?.scrollTo({ left: i * track.current.clientWidth, behavior: 'smooth' })

  const handleImported = async (next: Routine) => {
    await onImported(next)
    const w = mostRecentWeek(next, localIsoDate())!
    setView({ weekKey: w.key, dayName: findDay(w, view.dayName)?.name, blockIndex: 0 })
    setPickerOpen(false)
    setSettingsOpen(false)
  }

  const copyWorkout = async () => {
    if (!day) return
    const title = `${day.name} · ${week.month} Week ${week.number}${week.startDate ? ` (${formatDate(week.startDate)})` : ''}`
    const text = formatWorkoutForSheet(
      title,
      day.blocks.map((b) => ({ label: b.label, log: logs.get(b.key) })),
    )
    if (!text) return showToast('Nothing logged for this day yet')
    showToast((await copyText(text)) ? 'Workout copied' : 'Could not copy')
  }

  return (
    <div className="workout">
      <header className="topbar">
        <div className="topbar-row">
          <button type="button" className="week-button" onClick={() => setPickerOpen(true)} aria-haspopup="dialog">
            <span className="week-title">
              {week.month} · Week {week.number}
            </span>
            <span className="week-date">{formatDate(week.startDate)} ▾</span>
          </button>
          <button type="button" className="icon-btn" onClick={() => setSettingsOpen(true)} aria-label="Settings" aria-haspopup="dialog">
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="12" cy="12" r="3" />
              <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
            </svg>
          </button>
        </div>
        <div className="segmented" role="tablist" aria-label="Day">
          {week.days.map((d) => (
            <button
              key={d.key}
              type="button"
              role="tab"
              aria-selected={d.key === day?.key}
              className={d.key === day?.key ? 'is-active' : ''}
              onClick={() => setView((v) => ({ ...v, dayName: d.name, blockIndex: 0 }))}
            >
              {d.name}
            </button>
          ))}
        </div>
        {day?.equipment && (
          <p className="equipment">
            <span>Equipment</span> {day.equipment.replace(/\s*\n\s*/g, ' ')}
          </p>
        )}
      </header>

      <div className="track" ref={track} onScroll={onScroll}>
        {day && blocks.map((b) => <BlockCard key={b.key} week={week} day={day} block={b} />)}
      </div>

      <footer className="bottombar">
        <div className="dots" role="tablist" aria-label="Blocks">
          {blocks.map((b, i) => (
            <button
              key={b.key}
              type="button"
              role="tab"
              aria-label={b.label}
              aria-selected={i === blockIndex}
              className={`dot${i === blockIndex ? ' is-active' : ''}`}
              onClick={() => goTo(i)}
            />
          ))}
        </div>
        <div className="actions">
          {week.playlist?.link && (
            <a className="btn btn-secondary" href={week.playlist.link} target="_blank" rel="noopener noreferrer">
              ▶ Videos
            </a>
          )}
          <button type="button" className="btn btn-secondary" onClick={copyWorkout} aria-label="Copy whole workout">
            Copy workout
          </button>
          <a className="btn btn-spotify" href="spotify:" aria-label="Open Spotify">
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
              <circle cx="12" cy="12" r="12" fill="#1ed760" />
              <path
                d="M6.5 9.3c3.7-1.1 8-.7 11 1.1M7 12.4c3-.9 6.6-.5 9.1 1M7.5 15.3c2.5-.7 5.2-.4 7.3.8"
                stroke="#0b0d10"
                strokeWidth="1.7"
                strokeLinecap="round"
                fill="none"
              />
            </svg>
          </a>
        </div>
      </footer>

      {settingsOpen && (
        <SettingsSheet routine={routine} onImported={handleImported} onClose={() => setSettingsOpen(false)} />
      )}

      <Toast />

      {pickerOpen && (
        <WeekPicker
          routine={routine}
          current={week}
          onClose={() => setPickerOpen(false)}
          onImported={handleImported}
          onPick={(w) => {
            setView((v) => ({ weekKey: w.key, dayName: findDay(w, v.dayName)?.name, blockIndex: 0 }))
            setPickerOpen(false)
          }}
        />
      )}
    </div>
  )
}
