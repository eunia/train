import { useState } from 'react'
import { Sheet } from '../components/Sheet'
import { formatClock } from '../timer/format'
import { configForType, LONG_PRESETS, newDraft, SHORT_PRESETS } from './defaults'
import { describeConfig } from './describe'
import { GET_READY_OPTIONS, loadGetReady, saveGetReady, type GetReady } from './prefs'
import { CountStepper, TimeStepper } from './Steppers'
import { SETUP_TYPE_NAMES, SETUP_TYPES, type SetupConfig, type TimerDraft } from './types'

function ConfigFields({ config, onChange }: { config: SetupConfig; onChange: (c: SetupConfig) => void }) {
  switch (config.type) {
    case 'countdown':
      return <TimeStepper label="Time" value={config.duration} presets={SHORT_PRESETS} onChange={(duration) => onChange({ ...config, duration })} />
    case 'amrap':
      return <TimeStepper label="Time" value={config.duration} presets={LONG_PRESETS} onChange={(duration) => onChange({ ...config, duration })} />
    case 'emom': {
      const interval = config.interval ?? 60
      return (
        <>
          <TimeStepper label="Every" value={interval} presets={SHORT_PRESETS} onChange={(i) => onChange({ ...config, interval: i })} />
          <CountStepper
            label="For"
            value={config.rounds}
            display={formatClock(interval * config.rounds)}
            sub={`${config.rounds} round${config.rounds === 1 ? '' : 's'}`}
            onChange={(rounds) => onChange({ ...config, rounds })}
          />
        </>
      )
    }
    case 'work-rest':
      return (
        <>
          <TimeStepper label="Work" value={config.work} presets={SHORT_PRESETS} onChange={(work) => onChange({ ...config, work })} />
          <TimeStepper label="Rest" value={config.rest} min={0} presets={SHORT_PRESETS} onChange={(rest) => onChange({ ...config, rest })} />
          <CountStepper label="Rounds" value={config.rounds} onChange={(rounds) => onChange({ ...config, rounds })} />
        </>
      )
    case 'for-time':
      return config.cap ? (
        <>
          <TimeStepper label="Cap" value={config.cap} presets={LONG_PRESETS} onChange={(cap) => onChange({ ...config, cap })} />
          <button type="button" className="btn btn-ghost small-btn" onClick={() => onChange({ type: 'for-time' })}>
            Remove time cap
          </button>
        </>
      ) : (
        <button type="button" className="btn btn-ghost small-btn" onClick={() => onChange({ type: 'for-time', cap: 900 })}>
          + Add a time cap
        </button>
      )
  }
}

function TimerEditor({ draft, index, onChange, onRemove }: { draft: TimerDraft; index: number; onChange: (d: TimerDraft) => void; onRemove: () => void }) {
  return (
    <div className="tedit">
      <div className="tedit-head">
        <span className="tedit-num">Timer {index + 1}</span>
        <span className="muted small">{describeConfig(draft.config)}</span>
        <button type="button" className="remove-btn" onClick={onRemove} aria-label={`Remove timer ${index + 1}`}>
          ✕
        </button>
      </div>
      <div className="tedit-types" role="radiogroup" aria-label="Timer type">
        {SETUP_TYPES.map((t) => (
          <button
            key={t}
            type="button"
            role="radio"
            aria-checked={draft.config.type === t}
            className={`chip${draft.config.type === t ? ' is-on' : ''}`}
            onClick={() => draft.config.type !== t && onChange({ ...draft, config: configForType(t, draft.config) })}
          >
            {SETUP_TYPE_NAMES[t]}
          </button>
        ))}
      </div>
      <ConfigFields config={draft.config} onChange={(config) => onChange({ ...draft, config })} />
      <input
        className="text-input tedit-label"
        placeholder="Name (optional), e.g. Pigeon L"
        aria-label={`Timer ${index + 1} name`}
        autoComplete="off"
        value={draft.label}
        onChange={(e) => onChange({ ...draft, label: e.target.value })}
      />
    </div>
  )
}

interface Props {
  title: string
  /** Starting point: the block's saved timers, else the suggestions. */
  initial: TimerDraft[]
  onSave: (drafts: TimerDraft[]) => void
  onClose: () => void
}

/** Quick picker for a block's timers. Several labeled timers per block. */
export function TimerPicker({ title, initial, onSave, onClose }: Props) {
  const [drafts, setDrafts] = useState<TimerDraft[]>(() => (initial.length ? initial : [newDraft()]))
  const [dirty, setDirty] = useState(false)
  const [getReady, setGetReady] = useState<GetReady>(loadGetReady)

  const change = (next: TimerDraft[]) => {
    setDrafts(next)
    setDirty(true)
  }
  const save = () => {
    onSave(drafts)
    onClose()
  }

  return (
    // Closing with Done or the backdrop keeps any changes, like the log does.
    <Sheet title={title} onClose={dirty ? save : onClose}>
      <div className="tpicker">
        {drafts.map((d, i) => (
          <TimerEditor
            key={i}
            index={i}
            draft={d}
            onChange={(nd) => change(drafts.map((x, j) => (j === i ? nd : x)))}
            onRemove={() => change(drafts.filter((_, j) => j !== i))}
          />
        ))}
        <button type="button" className="btn btn-secondary" onClick={() => change([...drafts, newDraft()])}>
          + Add {drafts.length ? 'another ' : ''}timer
        </button>

        <div className="tpicker-ready">
          <span className="tstep-label">Get ready</span>
          <div className="segmented" role="radiogroup" aria-label="Get-ready countdown">
            {GET_READY_OPTIONS.map((v) => (
              <button
                key={v}
                type="button"
                role="radio"
                aria-checked={v === getReady}
                className={v === getReady ? 'is-active' : ''}
                onClick={() => {
                  setGetReady(v)
                  saveGetReady(v)
                }}
              >
                {v}s
              </button>
            ))}
          </div>
        </div>

        <button type="button" className="btn btn-primary tpicker-save" onClick={save}>
          {drafts.length ? `Save ${drafts.length === 1 ? 'timer' : `${drafts.length} timers`}` : 'Remove timers'}
        </button>
      </div>
    </Sheet>
  )
}
