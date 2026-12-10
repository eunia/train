import { describe, expect, it } from 'vitest'
import { plannedReps } from './defaults'
import type { SetEntry } from './types'
import { stepFrom, weightGuesses, weightsFromText, weightSteps , rowGuesses } from './weights'

const set = (weight: string, reps = '6'): SetEntry => ({ weight, unit: 'lb', reps })

describe('plannedReps', () => {
  it('reads the count of the first exercise line', () => {
    expect(plannedReps('Every 2:00 X 8:00 (4 sets)\n6 Dual DB RDLs')).toBe(6)
    expect(plannedReps('Every 2:00 X 8:00 (4 sets)\n5 Dual DB Reverse Lunges (ea)\n+ :30 Wall Sit')).toBe(5)
    expect(plannedReps('EMOM 6\nMin 1: 5 DB Bench Press\nMin 2: 5 Upper Back Pulling Machine')).toBe(5)
    expect(plannedReps('3 Rounds\n10 Goblet Squats\n12 Hamstring Curls')).toBe(10)
    expect(plannedReps('8-10 Rows')).toBe(8)
  })
  it('ignores distances, calories, times and plain text', () => {
    expect(plannedReps('300m Row\n15 Cal Bike')).toBeUndefined()
    expect(plannedReps(':30 Plank\n1:00 treadmill')).toBeUndefined()
    expect(plannedReps('Alt V-ups')).toBeUndefined()
    expect(plannedReps('Complete the Following for time:\n18 - 14 - 10\nAlt DB Snatch')).toBeUndefined()
  })
})

describe('weights', () => {
  it('steps like a dumbbell rack, with logged odd values slotted in', () => {
    expect(weightSteps('lb').slice(0, 9)).toEqual(['2', '3', '5', '8', '10', '12', '15', '17.5', '20'])
    expect(weightSteps('lb', ['9'])).toContain('9')
    expect(stepFrom('25', 'lb', 1)).toBe('27.5')
    expect(stepFrom('8', 'kg', 1)).toBe('9')
  })

  it('reads last time weights from sheet notes', () => {
    expect(weightsFromText('15, 20, 25, 30')).toEqual(['15', '20', '25', '30'])
    expect(weightsFromText('30x8, 35x6. Felt good')).toEqual(['30', '35'])
    expect(weightsFromText('20kg, 22.5kg')).toEqual(['20', '22.5'])
    expect(weightsFromText('felt heavy')).toEqual([])
    expect(weightsFromText('6:41, 9lb db')).toEqual([])
  })

  it('guesses from the set before and last time', () => {
    // First set, last time 15, 20, 25, 30: offer 15 and its neighbours.
    expect(weightGuesses(0, [set(''), set('')], ['15', '20', '25', '30'], 'lb')).toEqual(['12', '15', '17.5'])
    // Second set after 20 today: same, one up, last time's 20.
    expect(weightGuesses(1, [set('20'), set('')], ['15', '20', '25', '30'], 'lb')).toEqual(['17.5', '20', '22.5', '25'])
    // Nothing to go on.
    expect(weightGuesses(0, [set('')], [], 'lb')).toEqual([])
  })
})

describe('rowGuesses', () => {
  const set = (weight = '') => ({ weight, unit: 'lb' as const, reps: '6' })
  it('centers on last time for the set, keeping the set before in view', () => {
    const last = ['15', '20', '25', '30']
    expect(rowGuesses(0, [set(), set()], last, 'lb')).toEqual(['12', '15', '17.5'])
    expect(rowGuesses(1, [set('15'), set()], last, 'lb')).toEqual(['15', '20', '22.5'])
    expect(rowGuesses(1, [set('17.5'), set()], last, 'lb')).toEqual(['17.5', '20', '22.5'])
    expect(rowGuesses(2, [set('10'), set(), set()], last, 'lb')).toEqual(['22.5', '25', '27.5'])
  })
  it('falls back to the set before, and offers nothing with no history', () => {
    expect(rowGuesses(1, [set('25'), set()], [], 'lb')).toEqual(['22.5', '25', '27.5'])
    expect(rowGuesses(0, [set()], [], 'lb')).toEqual([])
  })
})
