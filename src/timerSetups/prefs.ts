/** Get-ready countdown before every timer: 10 s by default, or 5 / 3. */
export const GET_READY_OPTIONS = [10, 5, 3] as const
export type GetReady = (typeof GET_READY_OPTIONS)[number]

const KEY = 'train:timer-get-ready'

export function loadGetReady(): GetReady {
  try {
    const v = Number(localStorage.getItem(KEY))
    return (GET_READY_OPTIONS as readonly number[]).includes(v) ? (v as GetReady) : 10
  } catch {
    return 10
  }
}

export function saveGetReady(v: GetReady): void {
  try {
    localStorage.setItem(KEY, String(v))
  } catch {
    // ignore
  }
}
