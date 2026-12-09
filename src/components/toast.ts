/** Fire-and-forget toast messages; <Toast /> displays them. */
export function showToast(message: string): void {
  window.dispatchEvent(new CustomEvent('train:toast', { detail: message }))
}
