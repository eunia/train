import { useMemo, useState } from 'react'
import { draftLog, editLog } from '../logging/draft'
import { formatLogForSheet, normalizeTime } from '../logging/format'
import { snapshotBlock } from '../logging/history'
import { useLogs } from '../logging/logsContext'
import { copyText } from '../logging/clipboard'
import type { BlockLog, OptionalField, SetEntry } from '../logging/types'
import { preferredUnit, rememberUnit } from '../logging/unitPrefs'
import { localIsoDate } from '../routine/select'
import type { Block, Day, Week } from '../routine/types'
import type { LastTime } from '../logging/history'
import { rowGuesses, weightsFromText } from '../logging/weights'
import { SetSheet } from './SetSheet'
import { showToast } from './toast'

const FIELD_LABELS: Record<OptionalField, string> = {
  time: 'Time',
  rounds: 'Rounds',
  distance: 'Distance',
  result: 'Result',
}
const FIELD_ORDER: OptionalField[] = ['time', 'rounds', 'distance', 'result']

interface Props {
  week: Week
  day: Day
  block: Block
  /** Last time for this exercise, for weight guesses. */
  lastTime?: LastTime
}

export function LogSection({ week, day, block, lastTime }: Props) {
  const { logs, updateLog } = useLogs()
  const saved = logs.get(block.key)
  const snapshot = useMemo(() => snapshotBlock(week, day, block), [week, day, block])
  const exerciseKey = snapshot.exerciseKeys[0]

  const draft = useMemo(() => draftLog(block, snapshot), [block, snapshot])

  const log = saved ?? draft
  const today = localIsoDate()
  const [editing, setEditing] = useState<number | null>(null)
  const [moreOpen, setMoreOpen] = useState(false)
  const [rechoose, setRechoose] = useState<number | null>(null)

  // Last time's weights for this exercise, one per set where known.
  const lastWeights = useMemo(() => {
    if (!lastTime) return []
    const { entry } = lastTime
    if (entry.source === 'log') return (logs.get(entry.blockKey)?.sets ?? []).map((s) => s.weight.trim()).filter(Boolean)
    return weightsFromText(entry.text)
  }, [lastTime, logs])

  const edit = (change: (l: BlockLog) => Partial<BlockLog>) => updateLog(block.key, (prev) => editLog(prev, draft, snapshot, change))

  const editSet = (i: number, patch: Partial<SetEntry>) =>
    edit((l) => ({ sets: l.sets.map((s, j) => (j === i ? { ...s, ...patch } : s)) }))

  const addSet = () =>
    edit((l) => {
      const last = l.sets[l.sets.length - 1]
      return { sets: [...l.sets, { weight: '', unit: last?.unit ?? preferredUnit(exerciseKey), reps: '' }] }
    })

  const removeLastSet = () => edit((l) => ({ sets: l.sets.slice(0, -1) }))

  const setUnit = (i: number, unit: SetEntry['unit']) => {
    rememberUnit(exerciseKey, unit)
    editSet(i, { unit })
  }

  const toggleField = (f: OptionalField) =>
    edit((l) => ({ fields: l.fields.includes(f) ? l.fields.filter((x) => x !== f) : [...l.fields, f] }))

  const copy = async () => {
    const text = formatLogForSheet(log)
    if (!text) return showToast('Nothing logged yet')
    showToast((await copyText(text)) ? 'Copied for the sheet' : 'Could not copy')
  }

  const on = (f: OptionalField) => log.fields.includes(f)
  const id = (name: string) => `${block.key}-${name}`

  return (
    <div className="log" id={id('log')}>
      <div className="log-head">
        <h3>Log</h3>
        <button type="button" className="icon-btn copy-icon" onClick={copy} aria-label="Copy for the sheet">
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <rect x="9" y="9" width="12" height="12" rx="2" />
            <path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1" />
          </svg>
        </button>
      </div>

      <ol className="sets">
        {log.sets.map((s, i) => {
          const choosing = !s.weight || rechoose === i
          const guesses = choosing ? rowGuesses(i, log.sets, lastWeights, s.unit) : []
          return (
            <li key={i} className="set-row">
              <span className="set-num" aria-hidden="true">
                {i + 1}
              </span>
              {choosing ? (
                <div className="row-guesses" role="group" aria-label={`Set ${i + 1} weight`}>
                  {guesses.map((g) => (
                    <button
                      key={g}
                      type="button"
                      className={`chip row-chip${g === s.weight ? ' is-on' : ''}`}
                      aria-pressed={g === s.weight}
                      onClick={() => {
                        editSet(i, { weight: g })
                        setRechoose(null)
                      }}
                    >
                      {g}
                    </button>
                  ))}
                  <button
                    type="button"
                    className="chip row-chip row-other"
                    onClick={() => setEditing(i)}
                    aria-label={guesses.length ? 'Other weight' : 'Add weight'}
                  >
                    {guesses.length ? '…' : `+ ${s.unit}`}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  className="set-text set-weight"
                  onClick={() => setRechoose(i)}
                  aria-label={`Set ${i + 1} weight ${s.weight} ${s.unit}. Tap to change`}
                >
                  {s.weight}
                  <span className="set-unit">{s.unit}</span>
                </button>
              )}
              <button
                type="button"
                className={`set-text set-reps${s.reps ? '' : ' is-empty'}`}
                onClick={() => setEditing(i)}
                aria-label={`Set ${i + 1} reps ${s.reps || 'not set'}. Tap to edit`}
              >
                <span className="times" aria-hidden="true">
                  ×
                </span>
                {s.reps || '–'}
              </button>
            </li>
          )
        })}
      </ol>

      {on('time') && (
        <label className="field" htmlFor={id('time')}>
          <span>Time</span>
          <input
            id={id('time')}
            className="num-input"
            inputMode="numeric"
            placeholder="mm:ss"
            autoComplete="off"
            value={log.time}
            onChange={(e) => edit(() => ({ time: e.target.value }))}
            onBlur={(e) => e.target.value && edit(() => ({ time: normalizeTime(e.target.value) }))}
          />
        </label>
      )}
      {on('rounds') && (
        <div className="field">
          <span>Rounds</span>
          <input
            className="num-input"
            inputMode="numeric"
            pattern="[0-9]*"
            placeholder="rounds"
            aria-label="Rounds"
            autoComplete="off"
            value={log.rounds}
            onChange={(e) => edit(() => ({ rounds: e.target.value }))}
          />
          <span className="times">+</span>
          <input
            className="num-input"
            inputMode="numeric"
            pattern="[0-9]*"
            placeholder="reps"
            aria-label="Extra reps"
            autoComplete="off"
            value={log.extraReps}
            onChange={(e) => edit(() => ({ extraReps: e.target.value }))}
          />
        </div>
      )}
      {on('distance') && (
        <label className="field" htmlFor={id('distance')}>
          <span>Distance</span>
          <input
            id={id('distance')}
            className="num-input"
            inputMode="decimal"
            placeholder="0"
            autoComplete="off"
            value={log.distance}
            onChange={(e) => edit(() => ({ distance: e.target.value }))}
          />
          <span className="muted">m</span>
        </label>
      )}
      {on('result') && (
        <label className="field field-wide" htmlFor={id('result')}>
          <span>Result</span>
          <input
            id={id('result')}
            className="text-input"
            placeholder="e.g. 8kg bells"
            autoComplete="off"
            value={log.result}
            onChange={(e) => edit(() => ({ result: e.target.value }))}
          />
        </label>
      )}

      <label className="notes" htmlFor={id('notes')}>
        <textarea id={id('notes')} rows={1} placeholder="Notes" value={log.notes} onChange={(e) => edit(() => ({ notes: e.target.value }))} />
      </label>

      <button type="button" className="btn btn-ghost log-more-btn" onClick={() => setMoreOpen((o) => !o)} aria-expanded={moreOpen}>
        {moreOpen ? 'Less' : 'More'}
      </button>
      {moreOpen && (
        <div className="log-more">
          <label className="log-date">
            <span className="muted">Done on</span>
            <input type="date" value={log.date || today} onChange={(e) => e.target.value && edit(() => ({ date: e.target.value }))} />
          </label>
          <div className="log-more-sets">
            <button type="button" className="btn btn-secondary" onClick={addSet}>
              + Add set
            </button>
            {log.sets.length > 1 && (
              <button type="button" className="btn btn-secondary" onClick={removeLastSet}>
                − Remove last set
              </button>
            )}
          </div>
          <div className="field-chips" role="group" aria-label="Extra fields">
            {FIELD_ORDER.map((f) => (
              <button key={f} type="button" className={`chip${on(f) ? ' is-on' : ''}`} aria-pressed={on(f)} onClick={() => toggleField(f)}>
                {on(f) ? '✓ ' : '+ '}
                {FIELD_LABELS[f]}
              </button>
            ))}
          </div>
        </div>
      )}

      {editing !== null && log.sets[editing] && (
        <SetSheet
          sets={log.sets}
          index={editing}
          lastWeights={lastWeights}
          onChange={editSet}
          onUnit={setUnit}
          onIndex={setEditing}
          onClose={() => {
            setEditing(null)
            setRechoose(null)
          }}
        />
      )}
    </div>
  )
}
