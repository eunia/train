import type { LastTime as LastTimeResult } from '../logging/history'
import { formatDate } from '../routine/format'

export function LastTime({ value }: { value: LastTimeResult | undefined }) {
  if (!value) return null
  const { entry, similar, matchName } = value
  const when = entry.source === 'log' ? formatDate(entry.date) : `week of ${formatDate(entry.date)}`
  return (
    <div className="last-time">
      <div className="last-time-head">
        <span>Last time</span>
        <span className="muted">
          {when}
          {entry.source === 'log' ? '' : ' · sheet'}
        </span>
      </div>
      {similar && <p className="last-time-similar">similar: {matchName}</p>}
      <p className="pre last-time-text">{entry.text}</p>
    </div>
  )
}
