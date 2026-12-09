import { useMemo } from 'react'
import { defaultFields, defaultSetCount } from '../logging/defaults'
import { formatLogForSheet, normalizeTime } from '../logging/format'
import { snapshotBlock } from '../logging/history'
import { useLogs } from '../logging/logsContext'
import { copyText } from '../logging/clipboard'
import type { BlockLog, OptionalField, SetEntry } from '../logging/types'
import { preferredUnit, rememberUnit } from '../logging/unitPrefs'
import { localIsoDate } from '../routine/select'
import type { Block, Day, Week } from '../routine/types'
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
}

export function LogSection({ week, day, block }: Props) {
  const { logs, updateLog } = useLogs()
  const saved = logs.get(block.key)
  const snapshot = useMemo(() => snapshotBlock(week, day, block), [week, day, block])
  const exerciseKey = snapshot.exerciseKeys[0]

  // What the form shows before anything is typed. Nothing is stored until the first edit.
  const draft = useMemo<BlockLog>(() => {
    const unit = preferredUnit(exerciseKey)
    return {
      blockKey: block.key,
      date: '',
      sets: Array.from({ length: defaultSetCount(block.content.text) }, () => ({ weight: '', unit, reps: '' })),
      fields: defaultFields(block.content.text),
      time: '',
      rounds: '',
      extraReps: '',
      distance: '',
      result: '',
      notes: '',
      block: snapshot,
      createdAt: '',
      updatedAt: '',
    }
  }, [block.key, block.content.text, exerciseKey, snapshot])

  const log = saved ?? draft
  const today = localIsoDate()

  const edit = (change: (l: BlockLog) => Partial<BlockLog>) =>
    updateLog(block.key, (prev) => {
      const base = prev ?? { ...draft, date: localIsoDate(), createdAt: new Date().toISOString() }
      // Keep the snapshot current with the latest import.
      return { ...base, ...change(base), block: snapshot, updatedAt: new Date().toISOString() }
    })

  const editSet = (i: number, patch: Partial<SetEntry>) =>
    edit((l) => ({ sets: l.sets.map((s, j) => (j === i ? { ...s, ...patch } : s)) }))

  const addSet = () =>
    edit((l) => {
      const last = l.sets[l.sets.length - 1]
      return { sets: [...l.sets, { weight: '', unit: last?.unit ?? preferredUnit(exerciseKey), reps: '' }] }
    })

  const removeSet = (i: number) => edit((l) => ({ sets: l.sets.filter((_, j) => j !== i) }))

  const toggleUnit = (i: number) => {
    const unit = log.sets[i].unit === 'lb' ? 'kg' : 'lb'
    rememberUnit(exerciseKey, unit)
    editSet(i, { unit })
  }

  const toggleField = (f: OptionalField) =>
    edit((l) => ({ fields: l.fields.includes(f) ? l.fields.filter((x) => x !== f) : [...l.fields, f] }))

  const copy = async () => {
    const text = formatLogForSheet(log)
    if (!text) return showToast('Nothing logged yet')
    showToast((await copyText(text)) ? 'Copied for sheet' : 'Could not copy')
  }

  const on = (f: OptionalField) => log.fields.includes(f)
  const id = (name: string) => `${block.key}-${name}`

  return (
    <div className="log">
      <div className="log-head">
        <h3>Log</h3>
        <label className="log-date">
          <span className="muted">Done</span>
          <input type="date" value={log.date || today} onChange={(e) => e.target.value && edit(() => ({ date: e.target.value }))} />
        </label>
      </div>

      <ol className="sets">
        {log.sets.map((s, i) => (
          <li key={i} className="set-row">
            <span className="set-num" aria-hidden="true">
              {i + 1}
            </span>
            <input
              className="num-input"
              inputMode="decimal"
              enterKeyHint="next"
              autoComplete="off"
              placeholder="wt"
              aria-label={`Set ${i + 1} weight`}
              value={s.weight}
              onChange={(e) => editSet(i, { weight: e.target.value })}
            />
            <button type="button" className="unit-btn" onClick={() => toggleUnit(i)} aria-label={`Set ${i + 1} unit, ${s.unit}. Tap to switch`}>
              {s.unit}
            </button>
            <span className="times" aria-hidden="true">
              ×
            </span>
            <input
              className="num-input"
              inputMode="numeric"
              pattern="[0-9]*"
              enterKeyHint="next"
              autoComplete="off"
              placeholder="reps"
              aria-label={`Set ${i + 1} reps`}
              value={s.reps}
              onChange={(e) => editSet(i, { reps: e.target.value })}
            />
            <button type="button" className="remove-btn" onClick={() => removeSet(i)} aria-label={`Remove set ${i + 1}`}>
              ✕
            </button>
          </li>
        ))}
      </ol>
      <button type="button" className="btn btn-secondary add-set" onClick={addSet}>
        + Add set
      </button>

      <div className="field-chips" role="group" aria-label="Extra fields">
        {FIELD_ORDER.map((f) => (
          <button key={f} type="button" className={`chip${on(f) ? ' is-on' : ''}`} aria-pressed={on(f)} onClick={() => toggleField(f)}>
            {on(f) ? '✓ ' : '+ '}
            {FIELD_LABELS[f]}
          </button>
        ))}
      </div>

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
        <span>Notes</span>
        <textarea id={id('notes')} rows={2} value={log.notes} onChange={(e) => edit(() => ({ notes: e.target.value }))} />
      </label>

      <button type="button" className="btn btn-secondary copy-btn" onClick={copy}>
        Copy for sheet
      </button>
    </div>
  )
}
