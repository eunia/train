import { useMemo, useRef } from 'react'
import { draftLog, editLog } from '../logging/draft'
import { findLastTime, snapshotBlock } from '../logging/history'
import { useLogs } from '../logging/logsContext'
import type { Block, Day, Note, Week } from '../routine/types'
import type { TimerResult } from '../timer'
import { BlockTimers } from '../timerSetups/BlockTimers'
import { logChangeFor } from '../timerSetups/result'
import { FormattedText } from './FormattedText'
import { LastTime } from './LastTime'
import { LogSection } from './LogSection'
import { showToast } from './toast'

function LinkedNote({ note }: { note: Note }) {
  if (!note.link) return <FormattedText text={note.text} className="note-text" />
  return (
    <a className="note-link" href={note.link} target="_blank" rel="noopener noreferrer">
      <span aria-hidden="true">▶ </span>
      <FormattedText text={note.text} />
    </a>
  )
}

export function BlockCard({ week, day, block }: { week: Week; day: Day; block: Block }) {
  const { history, updateLog } = useLogs()
  const lastTime = useMemo(
    () => findLastTime({ ...snapshotBlock(week, day, block), blockKey: block.key }, history),
    [week, day, block, history],
  )
  const logged = block.kind !== 'prep' // warm-ups don't get logged

  // A finished timer fills in the log right away (AMRAP rounds, stopwatch time); still editable.
  // The "Logged ..." message shows once you're back on the exercise.
  const loggedMessage = useRef<string>(undefined)
  const onTimerResult = (result: TimerResult) => {
    const filled = logged ? logChangeFor(result) : undefined
    if (!filled) return
    const snapshot = snapshotBlock(week, day, block)
    updateLog(block.key, (prev) => editLog(prev, draftLog(block, snapshot), snapshot, filled.change))
    loggedMessage.current = filled.message
  }
  const onTimerClosed = () => {
    const message = loggedMessage.current
    loggedMessage.current = undefined
    if (!message) return
    showToast(message)
    requestAnimationFrame(() => document.getElementById(`${block.key}-log`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
  }

  const clientParts = [block.clientNotes, ...block.extraNotes].filter((n): n is Note => !!n)

  return (
    <section className="card" aria-label={block.label}>
      <div className="card-scroll">
        <h2 className="card-label">{block.label}</h2>
        <LastTime value={lastTime} />

        {block.content.text ? (
          <FormattedText text={block.content.text} className="workout-text" />
        ) : (
          <p className="muted">Nothing in the sheet for this block.</p>
        )}

        <BlockTimers block={block} onResult={onTimerResult} onClosed={onTimerClosed} />

        {block.content.link && (
          <a className="btn btn-secondary card-video" href={block.content.link} target="_blank" rel="noopener noreferrer">
            ▶ Watch video
          </a>
        )}

        {clientParts.length > 0 && (
          <div className="client-notes">
            <h3>Client notes (sheet)</h3>
            {clientParts.map((n, i) => (
              <LinkedNote key={i} note={n} />
            ))}
          </div>
        )}

        {logged && <LogSection week={week} day={day} block={block} lastTime={lastTime} />}
      </div>
    </section>
  )
}
