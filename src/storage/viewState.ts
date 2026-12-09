/** Remembers the last week/day/block viewed (small, so localStorage). */
export interface ViewState {
  weekKey?: string
  dayName?: string
  blockIndex?: number
}

const KEY = 'train:view'

export function loadViewState(): ViewState {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}') as ViewState
  } catch {
    return {}
  }
}

export function saveViewState(state: ViewState): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(state))
  } catch {
    // Private mode or quota: not worth surfacing.
  }
}
