import { useRef, useState } from 'react'
import { BackupError, makeBackup, mergeRecords, parseBackup } from '../logging/backup'
import { useLogs } from '../logging/logsContext'
import { localIsoDate } from '../routine/select'
import type { Routine } from '../routine/types'
import { useTimerSetups } from '../timerSetups/context'
import { loadLogs, loadTimerSetups, saveLogs, saveTimerSetups } from '../storage/dataDb'
import { ImportButton } from './ImportButton'
import { Sheet } from './Sheet'
import { showToast } from './toast'

interface Props {
  routine: Routine
  onImported: (routine: Routine) => Promise<void>
  onClose: () => void
}

export function SettingsSheet({ routine, onImported, onClose }: Props) {
  const { flush, reload, logs } = useLogs()
  const timerSetups = useTimerSetups()
  const fileInput = useRef<HTMLInputElement>(null)
  const [message, setMessage] = useState<string>()

  async function exportBackup() {
    await flush()
    const backup = makeBackup(await loadLogs(), await loadTimerSetups())
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `train-backup-${localIsoDate()}.json`
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 10_000)
    setMessage(`Exported ${backup.logs.length} logs and ${backup.timerSetups.length} timer setups.`)
  }

  async function importBackup(file: File | undefined) {
    if (!file) return
    try {
      await flush()
      const backup = parseBackup(await file.text())
      const logsMerge = mergeRecords(await loadLogs(), backup.logs, (l) => l.blockKey)
      const timerMerge = mergeRecords(await loadTimerSetups(), backup.timerSetups, (t) => t.id)
      await saveLogs(logsMerge.toWrite)
      await saveTimerSetups(timerMerge.toWrite)
      await reload()
      await timerSetups.reload()
      const msg = `Restored: ${logsMerge.added} new and ${logsMerge.updated} updated logs, ${timerMerge.added + timerMerge.updated} timer setups. ${logsMerge.unchanged + timerMerge.unchanged} already up to date.`
      setMessage(msg)
      showToast('Backup restored')
    } catch (e) {
      setMessage(e instanceof BackupError ? e.message : 'Could not read that backup file.')
    } finally {
      if (fileInput.current) fileInput.current.value = ''
    }
  }

  return (
    <Sheet title="Settings" onClose={onClose}>
      <div className="settings">
        <section>
          <h3>Backup</h3>
          <p className="muted small">
            Your logs ({logs.size}) and timer setups live only on this phone. Export a backup now and then. Importing a backup
            merges it in: nothing is duplicated, and the newest version of each log wins.
          </p>
          <div className="settings-buttons">
            <button type="button" className="btn btn-secondary" onClick={exportBackup}>
              Export backup
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => fileInput.current?.click()}>
              Import backup
            </button>
            <input
              ref={fileInput}
              type="file"
              hidden
              accept=".json,application/json"
              onChange={(e) => importBackup(e.target.files?.[0])}
            />
          </div>
          {message && (
            <p className="small" role="status">
              {message}
            </p>
          )}
        </section>
        <section>
          <h3>Routine</h3>
          <p className="muted small">
            Imported {new Date(routine.importedAt).toLocaleDateString()}
            {routine.sourceFileName ? ` from ${routine.sourceFileName}` : ''}. Importing again replaces the routine. Your logs are
            kept.
          </p>
          <ImportButton className="btn btn-secondary" label="Import new sheet" onImported={onImported} />
        </section>
      </div>
    </Sheet>
  )
}
