import type { SetEntry, WeightUnit } from '../logging/types'
import { weightGuesses, weightSteps } from '../logging/weights'
import { NumberWheel } from './NumberWheel'
import { Sheet } from './Sheet'

const REPS = Array.from({ length: 51 }, (_, i) => String(i))

interface Props {
  sets: SetEntry[]
  index: number
  /** Last time's weights for this exercise, one per set where known. */
  lastWeights: string[]
  onChange: (index: number, patch: Partial<SetEntry>) => void
  onUnit: (index: number, unit: WeightUnit) => void
  onIndex: (index: number) => void
  onClose: () => void
}

/**
 * Edit one set without typing: tap a guessed weight, or scroll to it;
 * reps start at the plan and scroll from there. "Next set" moves on.
 */
export function SetSheet({ sets, index, lastWeights, onChange, onUnit, onIndex, onClose }: Props) {
  const set = sets[index]
  const guesses = weightGuesses(index, sets, lastWeights, set.unit)
  const weights = ['', ...weightSteps(set.unit, [set.weight, ...guesses])]
  const reps = set.reps && !REPS.includes(set.reps) ? [...REPS, set.reps] : REPS
  const last = index === sets.length - 1
  // Where the weight wheel opens: the weight, else the best guess, else a middling dumbbell.
  const wheelWeight = set.weight || guesses[Math.floor((guesses.length - 1) / 2)] || (set.unit === 'kg' ? '10' : '20')

  return (
    <Sheet title={`Set ${index + 1} of ${sets.length}`} onClose={onClose}>
      <div className="setsheet">
        {guesses.length > 0 && (
          <div className="setsheet-guesses" role="group" aria-label="Weight guesses">
            {guesses.map((g) => (
              <button
                key={g}
                type="button"
                className={`chip weight-chip${g === set.weight ? ' is-on' : ''}`}
                aria-pressed={g === set.weight}
                onClick={() => onChange(index, { weight: g })}
              >
                {g}
                <span className="weight-chip-unit">{set.unit}</span>
              </button>
            ))}
          </div>
        )}

        <div className="setsheet-wheels">
          <div className="setsheet-col">
            <div className="setsheet-col-head">
              <span>Weight</span>
              <button
                type="button"
                className="unit-toggle"
                onClick={() => onUnit(index, set.unit === 'lb' ? 'kg' : 'lb')}
                aria-label={`Unit ${set.unit}. Tap to switch`}
              >
                {set.unit}
              </button>
            </div>
            <NumberWheel
              key={`w-${index}-${set.unit}`}
              label="Weight"
              values={weights}
              value={set.weight || wheelWeight}
              format={(v) => v || '—'}
              onChange={(weight) => onChange(index, { weight })}
            />
          </div>
          <div className="setsheet-col">
            <div className="setsheet-col-head">
              <span>Reps</span>
            </div>
            <NumberWheel key={`r-${index}`} label="Reps" values={reps} value={set.reps || '0'} onChange={(r) => onChange(index, { reps: r })} />
          </div>
        </div>

        <button type="button" className="btn btn-primary setsheet-next" onClick={() => (last ? onClose() : onIndex(index + 1))}>
          {last ? 'Done' : `Next: set ${index + 2}`}
        </button>
      </div>
    </Sheet>
  )
}
