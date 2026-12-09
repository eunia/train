import { useEffect, useState } from 'react'

export function Toast() {
  const [message, setMessage] = useState<string>()
  useEffect(() => {
    let t: number | undefined
    const on = (e: Event) => {
      setMessage((e as CustomEvent<string>).detail)
      window.clearTimeout(t)
      t = window.setTimeout(() => setMessage(undefined), 2200)
    }
    window.addEventListener('train:toast', on)
    return () => {
      window.removeEventListener('train:toast', on)
      window.clearTimeout(t)
    }
  }, [])
  return (
    <div className={`toast${message ? ' is-visible' : ''}`} role="status" aria-live="polite">
      {message}
    </div>
  )
}
