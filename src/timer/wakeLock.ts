// Keep the screen on while a timer runs. Supported in iOS Safari 16.4+ and
// in home-screen apps from iOS 18.4; silently does nothing elsewhere.
// The browser drops the lock when the page is hidden, so re-acquire it
// when the page becomes visible again.

let sentinel: WakeLockSentinel | null = null
let wanted = false

async function acquire(): Promise<void> {
  if (!wanted || sentinel || document.visibilityState !== 'visible' || !('wakeLock' in navigator)) return
  try {
    sentinel = await navigator.wakeLock.request('screen')
    sentinel.addEventListener('release', () => {
      sentinel = null
    })
  } catch {
    // Denied (low battery, not allowed, ...). The timer still works.
  }
}

function onVisibility(): void {
  void acquire()
}

export function keepScreenOn(on: boolean): void {
  if (on === wanted) return
  wanted = on
  if (on) {
    document.addEventListener('visibilitychange', onVisibility)
    void acquire()
  } else {
    document.removeEventListener('visibilitychange', onVisibility)
    void sentinel?.release()
    sentinel = null
  }
}
