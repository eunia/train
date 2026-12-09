import { useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import type { Block } from '../routine/types'
import { TimerScreen, type TimerResult } from '../timer'
import { unlockAudio } from '../timer/sound'
import { useTimerSetups } from './context'
import { describeConfig, draftTitle } from './describe'
import { detectTimers } from './detect'
import { loadGetReady } from './prefs'
import { suggestFromHistory } from './suggest'
import { TimerPicker } from './TimerPicker'
import type { TimerDraft } from './types'
import './timerSetups.css'

type Shown = { drafts: TimerDraft[]; from: 'saved' | 'history' | 'sheet' }

/**
 * The block's timers as big Start buttons, plus "Set timer". Before any are
 * saved, offers the timers saved on a similar block in another week, or the
 * ones implied by the trainer's text, so a timed block starts with one tap.
 */
interface Props {
  block: Block
  /** The timer ended: log its result (the Done screen is still showing). */
  onResult: (result: TimerResult) => void
  /** The timer screen closed and you're back on the exercise. */
  onClosed: () => void
}

export function BlockTimers({ block, onResult, onClosed }: Props) {
  const { all, forBlock, saveBlock } = useTimerSetups()
  const [pickerOpen, setPickerOpen] = useState(false)
  const [running, setRunning] = useState<TimerDraft | null>(null)
  const text = block.content.text

  const shown = useMemo<Shown>(() => {
    const saved = forBlock(block.key)
    if (saved.length) return { from: 'saved', drafts: saved.map(({ id, label, config }) => ({ id, label, config })) }
    const history = suggestFromHistory(block.key, block.kind, text, all)
    if (history.length) {
      return { from: 'history', drafts: history.map(({ label, config }) => ({ label, config })) }
    }
    return { from: 'sheet', drafts: detectTimers(text) }
  }, [all, forBlock, block.key, block.kind, text])

  const start = (d: TimerDraft) => {
    unlockAudio() // must happen inside the tap for sound on iPhone
    setRunning(d)
  }

  return (
    <div className="block-timers">
      {shown.drafts.map((d, i) => (
        <button key={d.id ?? i} type="button" className="btn timer-start" onClick={() => start(d)}>
          <span className="timer-start-play" aria-hidden="true">
            ▶
          </span>
          <span className="timer-start-text">
            <span className="timer-start-title">{d.label.trim() || 'Start'}</span>
            <span className="timer-start-sub">{describeConfig(d.config)}</span>
          </span>
        </button>
      ))}
      <div className="block-timers-foot">
        <button type="button" className="btn btn-ghost set-timer" onClick={() => setPickerOpen(true)} aria-haspopup="dialog">
          ⏱ {shown.from === 'saved' ? 'Edit timers' : 'Set timer'}
        </button>
      </div>

      {pickerOpen && (
        <TimerPicker
          title={`Timers · ${block.label}`}
          initial={shown.drafts}
          onSave={(drafts) => void saveBlock(block.key, { kind: block.kind, text }, drafts)}
          onClose={() => setPickerOpen(false)}
        />
      )}

      {running &&
        createPortal(
          <TimerScreen
            config={{ ...running.config, prep: loadGetReady(), label: `${block.label} · ${draftTitle(running)}` }}
            autoStart
            exitLabel="Back to exercise"
            onDone={onResult}
            onExit={() => {
              setRunning(null)
              onClosed()
            }}
          />,
          document.body,
        )}
    </div>
  )
}
