import assert from 'node:assert/strict'
import { test } from 'node:test'
import { formatClock, formatDuration } from './format.ts'

test('formatClock', () => {
  assert.equal(formatClock(0), '0:00')
  assert.equal(formatClock(75), '1:15')
  assert.equal(formatClock(600), '10:00')
  assert.equal(formatClock(3725), '1:02:05')
  assert.equal(formatClock(-3), '0:00')
})

test('formatDuration', () => {
  assert.equal(formatDuration(20), '20s')
  assert.equal(formatDuration(120), '2 min')
  assert.equal(formatDuration(90), '1:30')
  assert.equal(formatDuration(Infinity), 'no cap')
})
