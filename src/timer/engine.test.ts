import assert from 'node:assert/strict'
import { describe, test } from 'vitest'
import { TimerEngine } from './engine.ts'
import { formatClock } from './format.ts'
import { buildPlan } from './plan.ts'
import type { TimerConfig, TimerEvent } from './types.ts'

function clock(start = 1_000_000) {
  let t = start
  return { now: () => t, advance: (ms: number) => (t += ms) }
}

/** Run the engine in `step` ms ticks for `ms`, collecting events. */
function run(engine: TimerEngine, c: ReturnType<typeof clock>, ms: number, step = 100): TimerEvent[] {
  const events: TimerEvent[] = []
  for (let i = 0; i < ms; i += step) {
    c.advance(step)
    events.push(...engine.tick().events)
  }
  return events
}

const phases = (cfg: TimerConfig) => buildPlan(cfg).segments.map((s) => `${s.phase}${s.round}:${s.duration}`)

describe('buildPlan', () => {
  test('work-rest: no rest after the last round, prep first', () => {
    assert.deepEqual(phases({ type: 'work-rest', work: 120, rest: 60, rounds: 3 }), [
      'prep0:10', 'work1:120', 'rest1:60', 'work2:120', 'rest2:60', 'work3:120',
    ])
    assert.equal(buildPlan({ type: 'work-rest', work: 120, rest: 60, rounds: 5 }).totalDuration, 10 + 5 * 120 + 4 * 60)
  })

  test('tabata defaults to 20/10 x 8', () => {
    const plan = buildPlan({ type: 'tabata', prep: 0 })
    assert.equal(plan.totalRounds, 8)
    assert.equal(plan.segments.length, 15)
    assert.equal(plan.totalDuration, 8 * 20 + 7 * 10)
  })

  test('emom defaults to 60s intervals, no rest', () => {
    assert.deepEqual(phases({ type: 'emom', rounds: 3, prep: 0 }), ['work1:60', 'work2:60', 'work3:60'])
  })

  test('amrap is one countdown; for-time counts up, open-ended without cap', () => {
    assert.deepEqual(phases({ type: 'amrap', duration: 600, prep: 5 }), ['prep0:5', 'work1:600'])
    const open = buildPlan({ type: 'for-time', prep: 0 })
    assert.equal(open.segments[0].countUp, true)
    assert.equal(open.totalDuration, Infinity)
    assert.equal(buildPlan({ type: 'for-time', cap: 900, prep: 0 }).totalDuration, 900)
  })

  test('zero rest drops rest segments', () => {
    assert.deepEqual(phases({ type: 'work-rest', work: 30, rest: 0, rounds: 2, prep: 0 }), ['work1:30', 'work2:30'])
  })

  test('rejects bad configs', () => {
    assert.throws(() => buildPlan({ type: 'work-rest', work: 0, rest: 10, rounds: 2 }), RangeError)
    assert.throws(() => buildPlan({ type: 'emom', rounds: 0 }), RangeError)
    assert.throws(() => buildPlan({ type: 'amrap', duration: -5 }), RangeError)
    assert.throws(() => buildPlan({ type: 'nope' } as unknown as TimerConfig), TypeError)
  })
})

describe('TimerEngine', () => {
  test('walks through segments from the clock and finishes', () => {
    const c = clock()
    const e = new TimerEngine({ type: 'work-rest', work: 10, rest: 5, rounds: 2, prep: 3 }, c.now)
    assert.equal(e.snapshot().status, 'idle')
    e.start()
    assert.equal(e.snapshot().segment.phase, 'prep')
    c.advance(3000)
    let s = e.snapshot()
    assert.deepEqual([s.segment.phase, s.segment.round, s.segmentRemaining], ['work', 1, 10_000])
    c.advance(12_000)
    s = e.snapshot()
    assert.deepEqual([s.segment.phase, s.segmentRemaining, s.workoutElapsed], ['rest', 3000, 12_000])
    c.advance(60_000)
    s = e.snapshot()
    assert.equal(s.status, 'done')
    assert.equal(s.elapsed, 28_000)
    assert.equal(s.workoutElapsed, 25_000)
    assert.equal(s.segmentRemaining, 0)
  })

  test('pause freezes time; resume continues', () => {
    const c = clock()
    const e = new TimerEngine({ type: 'amrap', duration: 60, prep: 0 }, c.now)
    e.start()
    c.advance(10_000)
    e.pause()
    c.advance(500_000)
    assert.equal(e.snapshot().status, 'paused')
    assert.equal(e.snapshot().segmentRemaining, 50_000)
    e.resume()
    c.advance(5_000)
    assert.equal(e.snapshot().segmentRemaining, 45_000)
  })

  test('skip jumps to the next segment; skip on the last one finishes', () => {
    const c = clock()
    const e = new TimerEngine({ type: 'emom', rounds: 2, prep: 10 }, c.now)
    e.start()
    c.advance(2000)
    e.skip()
    assert.equal(e.snapshot().segment.round, 1)
    assert.equal(e.snapshot().segmentElapsed, 0)
    c.advance(1000)
    e.skip()
    assert.equal(e.snapshot().segment.round, 2)
    e.skip()
    assert.equal(e.snapshot().status, 'done')
  })

  test('open for-time counts up until finish', () => {
    const c = clock()
    const e = new TimerEngine({ type: 'for-time', prep: 0 }, c.now)
    e.start()
    c.advance(3_600_000 + 65_000)
    assert.equal(e.snapshot().status, 'running')
    assert.equal(formatClock(e.snapshot().segmentElapsed / 1000), '1:01:05')
    e.finish()
    c.advance(10_000)
    assert.equal(e.snapshot().status, 'done')
    assert.equal(e.snapshot().workoutElapsed, 3_665_000)
  })

  test('for-time with cap stops at the cap', () => {
    const c = clock()
    const e = new TimerEngine({ type: 'for-time', cap: 60, prep: 0 }, c.now)
    e.start()
    c.advance(90_000)
    assert.equal(e.snapshot().status, 'done')
    assert.equal(e.snapshot().workoutElapsed, 60_000)
  })

  test('reset returns to idle and can start again', () => {
    const c = clock()
    const e = new TimerEngine({ type: 'tabata', prep: 0 }, c.now)
    e.start()
    c.advance(30_000)
    e.reset()
    assert.equal(e.snapshot().status, 'idle')
    assert.equal(e.snapshot().elapsed, 0)
    e.start()
    c.advance(1000)
    assert.equal(e.snapshot().elapsed, 1000)
  })
})

describe('TimerEngine events', () => {
  test('start, 3-2-1 countdown and done cues', () => {
    const c = clock()
    const e = new TimerEngine({ type: 'work-rest', work: 6, rest: 5, rounds: 2, prep: 0 }, c.now)
    e.start()
    const events = [...e.tick().events, ...run(e, c, 20_000)]
    const summary = events.map((ev) =>
      ev.type === 'start' ? `${ev.segment.phase}${ev.segment.round}` : ev.type === 'countdown' ? ev.secondsLeft : 'done',
    )
    assert.deepEqual(summary, ['work1', 3, 2, 1, 'rest1', 3, 2, 1, 'work2', 3, 2, 1, 'done'])
  })

  test('no burst of stale beeps after the page was asleep', () => {
    const c = clock()
    const e = new TimerEngine({ type: 'amrap', duration: 60, prep: 0 }, c.now)
    e.start()
    e.tick()
    c.advance(58_500) // phone locked; no ticks
    assert.deepEqual(e.tick().events, [])
    c.advance(600)
    assert.deepEqual(e.tick().events, [{ type: 'countdown', secondsLeft: 1 }])
  })

  test('only the latest segment start is announced after a long gap', () => {
    const c = clock()
    const e = new TimerEngine({ type: 'emom', rounds: 5, prep: 0 }, c.now)
    e.start()
    e.tick()
    c.advance(150_000)
    const events = e.tick().events
    assert.equal(events.length, 1)
    assert.equal(events[0].type === 'start' && events[0].segment.round, 3)
  })

  test('no countdown while paused, done announced once', () => {
    const c = clock()
    const e = new TimerEngine({ type: 'amrap', duration: 10, prep: 0 }, c.now)
    e.start()
    e.tick()
    c.advance(7_500)
    e.tick()
    e.pause()
    assert.deepEqual(run(e, c, 5_000), [])
    e.finish()
    assert.deepEqual(e.tick().events, [{ type: 'done' }])
    assert.deepEqual(e.tick().events, [])
  })
})

describe('countdown', () => {
  test('is a single countdown segment', () => {
    assert.deepEqual(phases({ type: 'countdown', duration: 30, prep: 3 }), ['prep0:3', 'work1:30'])
    assert.throws(() => buildPlan({ type: 'countdown', duration: 0 }), RangeError)
  })
})
