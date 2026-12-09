/** "2026-11-09" -> "Nov 9" in the phone's locale. */
export function formatDate(iso: string | undefined): string {
  if (!iso) return ''
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' })
}
