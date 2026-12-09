// Public surface of the timer. A workout card only needs:
//
//   import { TimerScreen, type TimerConfig } from '../timer'
//   <TimerScreen config={{ type: 'work-rest', work: 120, rest: 60, rounds: 5 }} onExit={close} />
export { default as TimerScreen } from './TimerScreen.tsx'
export type { TimerResult, TimerScreenProps } from './TimerScreen.tsx'
export { TimerEngine } from './engine.ts'
export { buildPlan } from './plan.ts'
export { useTimer } from './useTimer.ts'
export type { TimerControls } from './useTimer.ts'
export * from './types.ts'
