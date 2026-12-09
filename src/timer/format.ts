/** 75 -> "1:15", 3725 -> "1:02:05". Seconds are floored. */
export function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = String(s % 60).padStart(2, '0')
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`
}

/** Short human duration for summaries: 90 -> "1:30", 20 -> "20s", 120 -> "2 min". */
export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds)) return 'no cap'
  if (seconds < 60) return `${seconds}s`
  if (seconds % 60 === 0) return `${seconds / 60} min`
  return formatClock(seconds)
}
