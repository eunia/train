import { useCallback, useEffect, useMemo, useState } from 'react'
import { TimerEngine } from './engine.ts'
import { cues, unlockAudio } from './sound.ts'
import type { TimerConfig, TimerEvent, TimerSnapshot } from './types.ts'
import { keepScreenOn } from './wakeLock.ts'

function playCue(event: TimerEvent): void {
  if (event.type === 'countdown') cues.countdown()
  else if (event.type === 'done') cues.done()
  else if (event.segment.phase === 'work') cues.work()
  else if (event.segment.phase === 'rest') cues.rest()
}

export interface TimerControls {
  snapshot: TimerSnapshot
  engine: TimerEngine
  /** Actions are stable for a given config. Call start from a tap handler: it also unlocks audio on iOS. */
  start: () => void
  pause: () => void
  resume: () => void
  skip: () => void
  finish: () => void
  /** Reset to the beginning without starting. */
  reset: () => void
}

/**
 * Runs a TimerEngine for a config, re-rendering every animation frame while
 * running and playing beeps / keeping the screen on as needed. A new config
 * (compared by value) gives a fresh timer. With autoStart, call unlockAudio()
 * in the tap that opens the timer, so beeps work on iPhone.
 */
export function useTimer(config: TimerConfig, options: { autoStart?: boolean } = {}): TimerControls {
  const key = JSON.stringify(config)
  const autoStart = !!options.autoStart
  const [current, setCurrent] = useState(() => fresh(key, autoStart))
  if (current.key !== key) setCurrent(fresh(key, autoStart)) // config changed: new timer
  const { engine, snapshot } = current
  const setSnapshot = useCallback((next: TimerSnapshot) => setCurrent((c) => (c.engine === engine ? { ...c, snapshot: next } : c)), [engine])

  const update = useCallback((): TimerSnapshot => {
    const { snapshot: next, events } = engine.tick()
    events.forEach(playCue)
    setSnapshot(next)
    return next
  }, [engine, setSnapshot])

  const running = snapshot.status === 'running'
  useEffect(() => {
    if (!running) return
    let frame = 0
    const loop = () => {
      if (update().status === 'running') frame = requestAnimationFrame(loop)
    }
    frame = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(frame)
  }, [running, update])

  const active = snapshot.status === 'running' || snapshot.status === 'paused'
  useEffect(() => {
    keepScreenOn(active)
  }, [active])
  useEffect(() => () => keepScreenOn(false), [])

  const act = useCallback(
    (fn: (e: TimerEngine) => void) => () => {
      fn(engine)
      update()
    },
    [engine, update],
  )

  const actions = useMemo(
    () => ({
      start: act((e) => {
        unlockAudio()
        e.start()
      }),
      pause: act((e) => e.pause()),
      resume: act((e) => {
        unlockAudio()
        e.resume()
      }),
      skip: act((e) => e.skip()),
      finish: act((e) => e.finish()),
      reset: act((e) => e.reset()),
    }),
    [act],
  )

  return { ...actions, snapshot, engine }
}

/** A new engine; started right away (no idle frame) when autoStart is set. */
function fresh(key: string, autoStart: boolean) {
  const engine = new TimerEngine(JSON.parse(key) as TimerConfig)
  if (autoStart) engine.start()
  return { key, engine, snapshot: engine.snapshot() }
}
