import type { Routine, Week } from '../routine/types'
import { formatDate } from '../routine/format'
import { ImportButton } from './ImportButton'
import { Sheet } from './Sheet'

interface Props {
  routine: Routine
  current: Week
  onPick: (week: Week) => void
  onImported: (routine: Routine) => Promise<void>
  onClose: () => void
}

export function WeekPicker({ routine, current, onPick, onImported, onClose }: Props) {
  const months = [...routine.months].reverse() // newest first
  return (
    <Sheet title="Choose week" onClose={onClose}>
      {months.map((m) => (
        <div key={m.name} className="picker-month">
          <h3>{m.name}</h3>
          <ul>
            {[...m.weeks].reverse().map((w) => (
              <li key={w.key}>
                <button
                  type="button"
                  className={`picker-week${w.key === current.key ? ' is-current' : ''}`}
                  aria-current={w.key === current.key}
                  onClick={() => onPick(w)}
                >
                  <span>Week {w.number}</span>
                  <span className="muted">{formatDate(w.startDate)}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ))}
      <div className="picker-import">
        <p className="muted small">
          Imported {new Date(routine.importedAt).toLocaleDateString()}
          {routine.sourceFileName ? ` from ${routine.sourceFileName}` : ''}. Importing again replaces the routine.
        </p>
        <ImportButton className="btn btn-secondary" label="Import new sheet" onImported={onImported} />
      </div>
    </Sheet>
  )
}
