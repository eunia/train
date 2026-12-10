import { useEffect, useState } from 'react'
import { ImportButton } from './components/ImportButton'
import { quoteFor } from './home/quotes'
import { WinterScene } from './home/WinterScene'
import { WorkoutView } from './components/WorkoutView'
import { LogsProvider } from './logging/LogsProvider'
import type { Routine } from './routine/types'
import { TimerSetupsProvider } from './timerSetups/TimerSetupsProvider'
import { loadRoutine, saveRoutine } from './storage/db'

type State = { status: 'loading' } | { status: 'empty' } | { status: 'ready'; routine: Routine }

export default function App() {
  const [state, setState] = useState<State>({ status: 'loading' })

  useEffect(() => {
    loadRoutine()
      .then((r) => setState(r ? { status: 'ready', routine: r } : { status: 'empty' }))
      .catch(() => setState({ status: 'empty' }))
  }, [])

  const onImported = async (routine: Routine) => {
    await saveRoutine(routine)
    setState({ status: 'ready', routine })
  }

  if (state.status === 'loading') return <main className="screen" />

  if (state.status === 'empty') {
    return (
      <main className="screen welcome">
        <WinterScene />
        <blockquote className="home-quote">{quoteFor()}</blockquote>
        <p className="muted">Import your trainer's sheet (.xlsx) to get started. It stays on this phone.</p>
        <ImportButton onImported={onImported} />
      </main>
    )
  }

  return (
    <LogsProvider routine={state.routine}>
      <TimerSetupsProvider>
        <WorkoutView key={state.routine.importedAt} routine={state.routine} onImported={onImported} />
      </TimerSetupsProvider>
    </LogsProvider>
  )
}
