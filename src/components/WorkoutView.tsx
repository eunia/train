import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { findDay, findWeek, localIsoDate, mostRecentWeek } from '../routine/select'
import type { Routine, Week } from '../routine/types'
import { loadViewState, saveViewState } from '../storage/viewState'
import { BlockCard } from './BlockCard'
import { HomeView } from './HomeView'
import { Toast } from './Toast'

interface Props {
  routine: Routine
  onImported: (routine: Routine) => Promise<void>
}

/** Reopening the app within this long goes straight back into the workout. */
const RESUME_MS = 3 * 60 * 60 * 1000

function initialView(routine: Routine) {
  const saved = loadViewState()
  const week = findWeek(routine, saved.weekKey) ?? mostRecentWeek(routine, localIsoDate())!
  const day = findDay(week, saved.dayName)
  const sameDay = saved.weekKey === week.key && day?.name === saved.dayName
  const resume = sameDay && saved.screen === 'workout' && Date.now() - (saved.activeAt ?? 0) < RESUME_MS
  return {
    weekKey: week.key,
    dayName: day?.name,
    blockIndex: sameDay ? (saved.blockIndex ?? 0) : 0,
    screen: resume ? ('workout' as const) : ('home' as const),
  }
}

/**
 * Home (pick week and day) and the workout itself: only the block cards,
 * with a way back home and Spotify. Nothing else on screen while training.
 */
export function WorkoutView({ routine, onImported }: Props) {
  const [view, setView] = useState(() => initialView(routine))
  const track = useRef<HTMLDivElement>(null)

  const week: Week = findWeek(routine, view.weekKey) ?? mostRecentWeek(routine, localIsoDate())!
  const day = findDay(week, view.dayName)
  const blocks = useMemo(() => day?.blocks ?? [], [day])
  const blockIndex = Math.min(view.blockIndex, Math.max(blocks.length - 1, 0))
  const inWorkout = view.screen === 'workout' && !!day

  useEffect(
    () => saveViewState({ weekKey: week.key, dayName: day?.name, blockIndex, screen: view.screen, activeAt: Date.now() }),
    [week.key, day?.name, blockIndex, view.screen],
  )

  // Jump to the remembered card when a workout opens.
  useLayoutEffect(() => {
    const el = track.current
    if (el) el.scrollLeft = blockIndex * el.clientWidth
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when a workout opens
  }, [inWorkout, week.key, day?.key])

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
    setView((v) => ({ weekKey: w.key, dayName: findDay(w, v.dayName)?.name, blockIndex: 0, screen: 'home' }))
  }

  if (!inWorkout) {
    return (
      <>
        <HomeView
          routine={routine}
          week={week}
          onPickWeek={(w) => setView((v) => ({ ...v, weekKey: w.key, dayName: findDay(w, v.dayName)?.name, blockIndex: 0 }))}
          onStart={(d) =>
            setView((v) => ({ ...v, dayName: d.name, blockIndex: d.name === v.dayName ? v.blockIndex : 0, screen: 'workout' }))
          }
          onImported={handleImported}
        />
        <Toast />
      </>
    )
  }

  return (
    <div className="workout">
      <div className="track" ref={track} onScroll={onScroll}>
        {blocks.map((b) => (
          <BlockCard key={b.key} week={week} day={day} block={b} />
        ))}
      </div>

      <footer className="bottombar">
        <button type="button" className="icon-btn" onClick={() => setView((v) => ({ ...v, screen: 'home' }))} aria-label="Home">
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M15 5l-7 7 7 7" />
          </svg>
        </button>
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
      </footer>

      <Toast />
    </div>
  )
}
