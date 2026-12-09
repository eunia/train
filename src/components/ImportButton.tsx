import { useRef, useState } from 'react'
import { importRoutineFile } from '../routine/importFile'
import type { Routine } from '../routine/types'

interface Props {
  onImported: (routine: Routine) => void | Promise<void>
  className?: string
  label?: string
}

/** Opens the system file picker for an .xlsx and parses it on the device. */
export function ImportButton({ onImported, className = 'btn btn-primary', label = 'Import sheet' }: Props) {
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()

  async function handle(file: File | undefined) {
    if (!file) return
    setBusy(true)
    setError(undefined)
    try {
      await onImported(await importRoutineFile(file))
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not read that file')
    } finally {
      setBusy(false)
      if (input.current) input.current.value = '' // allow re-picking the same file
    }
  }

  return (
    <>
      <button type="button" className={className} disabled={busy} onClick={() => input.current?.click()}>
        {busy ? 'Reading…' : label}
      </button>
      <input
        ref={input}
        type="file"
        hidden
        accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        onChange={(e) => handle(e.target.files?.[0])}
      />
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </>
  )
}
