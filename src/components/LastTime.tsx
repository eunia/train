import type { LastTime as LastTimeResult } from '../logging/history'
import { formatDate } from '../routine/format'

/** "Last time · Nov 16 / 8 Dual DB RDLs / 15, 20, 25, 30": the same exercise, what it was and what you did. */
export function LastTime({ value }: { value: LastTimeResult | undefined }) {
  if (!value) return null
  const { entry, similar, matchName, line } = value
  return (
    <div className="last-time">
      <div className="last-time-head">
        <span>Last time{similar ? ' (similar)' : ''}</span>
        <span className="muted">{formatDate(entry.date)}</span>
      </div>
      <p className="last-time-what">{line ?? matchName}</p>
      <p className="pre last-time-text">{entry.text}</p>
    </div>
  )
}
