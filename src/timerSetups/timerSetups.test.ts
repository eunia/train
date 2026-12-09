import { describe, expect, test } from 'vitest'
import { describeConfig } from './describe'
import { detectTimers } from './detect'
import { blockSimilarity, suggestFromHistory } from './suggest'
import type { TimerSetup } from './types'

const summary = (text: string) => detectTimers(text).map((d) => `${d.label ? d.label + ': ' : ''}${describeConfig(d.config)}`)

describe('detectTimers', () => {
  test('every X for Y', () => {
    expect(summary('Every 2:00 X 8:00 (4 sets)\n5 Dual DB Reverse Lunges (ea)\n+ :30 Wall Sit')).toEqual(['Every 2:00 for 8:00'])
    expect(detectTimers('Every 2:30 X 10:00\n12 Press')[0].config).toEqual({ type: 'emom', interval: 150, rounds: 4 })
  })

  test('EMOM and E2MOM, also when not on the first line', () => {
    expect(detectTimers('EMOM 6\nMin 1: 5 DB Bench Press\nMin 2: 5 Upper Back Pulling Machine')[0].config).toEqual({
      type: 'emom',
      interval: 60,
      rounds: 6,
    })
    expect(detectTimers('Push Ups\nEMOM 5\n2 X  Single Push ups w/ a :10 Rest between')[0].config).toEqual({ type: 'emom', interval: 60, rounds: 5 })
    expect(detectTimers('E2MOM 10\n5 Cleans')[0].config).toEqual({ type: 'emom', interval: 120, rounds: 5 })
  })

  test('AMRAP', () => {
    expect(summary('AMRAP12\n5 Dual DB Thrusters\n30 Russian Twists\n300m Row')).toEqual(['AMRAP 12:00'])
    expect(summary('AMRAP 10')).toEqual(['AMRAP 10:00'])
    expect(summary('AMRAP6\nincline treadmill')).toEqual(['AMRAP 6:00'])
  })

  test('for time -> stopwatch', () => {
    expect(summary('Complete the Following for time:\n18 - 14 - 10\nAlt DB Snatch\n200m Run')).toEqual(['Stopwatch'])
  })

  test('on/off -> work/rest', () => {
    expect(detectTimers('4 Rounds\n2:00 on/ 1:00 off\nBike')[0].config).toEqual({ type: 'work-rest', work: 120, rest: 60, rounds: 4 })
  })

  test('prep lines with times become labeled countdowns', () => {
    expect(summary('1:00 treadmill\n:30-1:00 Childs pose\n- - - - - -\n1-2 Rounds\n10 Glute Bridge Raises')).toEqual([
      'Treadmill: 1:00',
      'Childs pose: 0:30',
    ])
    expect(summary('Plank Series :20 each - Side, Side, Regular')).toEqual([
      'Plank Series · Side: 0:20',
      'Plank Series · Side: 0:20',
      'Plank Series · Regular: 0:20',
    ])
    expect(summary('Pigeon L :30\nPigeon R :30')).toEqual(['Pigeon L: 0:30', 'Pigeon R: 0:30'])
  })

  test('"each" / "ea" makes one timer per side', () => {
    expect(summary('Pigeon Stretch :30 each')).toEqual(['Pigeon Stretch · 1/2: 0:30', 'Pigeon Stretch · 2/2: 0:30'])
    expect(summary(':30 Pigeon (ea)\n1:00 Bike')).toEqual(['Pigeon · 1/2: 0:30', 'Pigeon · 2/2: 0:30', 'Bike: 1:00'])
    // "each" in an Every/AMRAP block is about reps, not extra timers.
    expect(summary('Every 2:00 X 8:00 (4 sets)\n5 Dual DB Reverse Lunges (ea)\n+ :30 Wall Sit')).toEqual(['Every 2:00 for 8:00'])
  })

  test('untimed blocks have none', () => {
    expect(detectTimers('3 Rounds for Quality:\n10 Rows')).toEqual([])
    expect(detectTimers('3 Rounds\n10 Goblet Squats\n250m Row\n15 Cal Row')).toEqual([])
    expect(detectTimers('')).toEqual([])
  })
})

function setup(p: Partial<TimerSetup> & { blockKey: string; text: string }): TimerSetup {
  return {
    id: `${p.blockKey}#${p.order ?? 0}`,
    label: '',
    config: { type: 'countdown', duration: 30 },
    order: 0,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
    ...p,
    source: { kind: 'main-move', text: p.text },
  }
}

describe('suggestFromHistory', () => {
  const emom = setup({
    blockKey: '2026-11-09/lower/main-move',
    text: 'Every 2:00 X 8:00 (4 sets)\n5 Dual DB Reverse Lunges (ea)\n+ :30 Wall Sit',
    config: { type: 'emom', interval: 120, rounds: 4 },
  })

  test('same timing line, different reps and exercise -> offered', () => {
    expect(blockSimilarity(emom.source.text, 'Every 2:00 X 8:00 (4 sets)\n6 Eccentric DB Bench Press')).toBe(1)
    const s = suggestFromHistory('2026-11-16/lower/main-move', 'main-move', 'Every 2:00 X 8:00 (4 sets)\n6 Dual DB Reverse Lunges (ea)', [emom])
    expect(s.map((x) => x.config)).toEqual([{ type: 'emom', interval: 120, rounds: 4 }])
  })

  test('different kind, different text, deleted or own block -> not offered', () => {
    expect(suggestFromHistory('x/lower/condi', 'condi', emom.source.text, [emom])).toEqual([])
    expect(suggestFromHistory('x/lower/main-move', 'main-move', 'Every 2:30 X 10:00\n12 Press', [emom])).toEqual([])
    expect(suggestFromHistory('x/lower/main-move', 'main-move', emom.source.text, [{ ...emom, deleted: true }])).toEqual([])
    expect(suggestFromHistory(emom.blockKey, 'main-move', emom.source.text, [emom])).toEqual([])
  })

  test('labeled prep timers follow the same exercises; newest wins a tie; order kept', () => {
    const text = 'Pigeon L\nPigeon R\n10 Cossack Squats'
    const prep = (blockKey: string, updatedAt: string, d: number) => [
      setup({ blockKey, text, label: 'Pigeon L', order: 0, updatedAt, config: { type: 'countdown', duration: d } }),
      setup({ blockKey, text, label: 'Pigeon R', order: 1, updatedAt, config: { type: 'countdown', duration: d } }),
    ].map((s) => ({ ...s, source: { kind: 'prep' as const, text } }))
    const old = prep('2026-11-02/lower/prep', '2026-11-02T00:00:00Z', 30)
    const recent = prep('2026-11-09/lower/prep', '2026-11-09T00:00:00Z', 45)
    const s = suggestFromHistory('2026-11-16/lower/prep', 'prep', 'Pigeon L\nPigeon R\n8 Cossack Squats', [...recent.reverse(), ...old])
    expect(s.map((x) => `${x.label} ${x.config.type === 'countdown' && x.config.duration}`)).toEqual(['Pigeon L 45', 'Pigeon R 45'])
  })
})

describe('blockChanges', () => {
  const source = { kind: 'prep' as const, text: 'Pigeon L\nPigeon R' }
  const t1 = '2026-01-01T00:00:00.000Z'
  const t2 = '2026-01-02T00:00:00.000Z'

  test('adds, keeps ids when editing, and tombstones removed setups', async () => {
    const { blockChanges, liveForBlock } = await import('./store')
    const first = blockChanges([], 'b', source, [
      { label: 'Pigeon L', config: { type: 'countdown', duration: 30 } },
      { label: 'Pigeon R ', config: { type: 'countdown', duration: 30 } },
    ], t1)
    expect(first.map((s) => [s.label, s.order, s.deleted])).toEqual([['Pigeon L', 0, undefined], ['Pigeon R', 1, undefined]])

    const [l, r] = first
    const second = blockChanges(first, 'b', source, [{ id: r.id, label: 'Pigeon R', config: { type: 'countdown', duration: 45 } }], t2)
    expect(second).toHaveLength(2)
    expect(second[0]).toMatchObject({ id: r.id, order: 0, createdAt: t1, updatedAt: t2, config: { duration: 45 } })
    expect(second[1]).toMatchObject({ id: l.id, deleted: true, updatedAt: t2 })

    const merged = new Map([...first, ...second].map((s) => [s.id, s]))
    expect(liveForBlock(merged.values(), 'b').map((s) => s.label)).toEqual(['Pigeon R'])
  })
})

describe('logChangeFor', () => {
  const log = { fields: ['time'] } as unknown as import('../logging/types').BlockLog

  test('AMRAP rounds -> rounds field; stopwatch -> time field', async () => {
    const { logChangeFor } = await import('./result')
    const amrap = logChangeFor({ config: { type: 'amrap', duration: 720 }, workoutSeconds: 720, rounds: 5 })!
    expect(amrap.change(log)).toEqual({ fields: ['time', 'rounds'], rounds: '5', extraReps: '' })
    expect(amrap.message).toBe('Logged 5 rounds')
    const sw = logChangeFor({ config: { type: 'for-time' }, workoutSeconds: 401 })!
    expect(sw.change(log)).toEqual({ fields: ['time'], time: '6:41' })
  })

  test('nothing to log for countdowns, intervals, or AMRAP with no rounds counted', async () => {
    const { logChangeFor } = await import('./result')
    expect(logChangeFor({ config: { type: 'countdown', duration: 30 }, workoutSeconds: 30 })).toBeUndefined()
    expect(logChangeFor({ config: { type: 'emom', interval: 120, rounds: 4 }, workoutSeconds: 480 })).toBeUndefined()
    expect(logChangeFor({ config: { type: 'amrap', duration: 720 }, workoutSeconds: 720, rounds: 0 })).toBeUndefined()
  })
})
