// TEMPORARY route for trying the timer; delete with this folder.
import { lazy, Suspense } from 'react'

const TimerDemo = lazy(() => import('./TimerDemo.tsx'))

export function TimerDemoRoute() {
  return (
    <Suspense fallback={null}>
      <TimerDemo />
    </Suspense>
  )
}
