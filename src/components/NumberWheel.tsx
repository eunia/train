import { useEffect, useLayoutEffect, useRef, useState } from 'react'

const ITEM = 48 // px, keep in sync with .wheel-item height

interface Props {
  label: string
  values: string[]
  value: string
  onChange: (value: string) => void
  /** How a value shows in the wheel, e.g. '' -> '—'. */
  format?: (value: string) => string
}

/**
 * A scroll wheel: flick up or down, the middle row is the value. Opening it
 * never changes anything; only a scroll or tap by you does.
 */
export function NumberWheel({ label, values, value, onChange, format = (v) => v }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const touched = useRef(false)
  const settle = useRef<number | undefined>(undefined)
  const index = Math.max(0, values.indexOf(value))
  const [center, setCenter] = useState(index)

  // Follow the value when it changes from outside (a guess chip, the next set).
  useLayoutEffect(() => {
    const el = ref.current
    if (el && Math.round(el.scrollTop / ITEM) !== index) el.scrollTop = index * ITEM
  }, [index])

  useEffect(() => () => window.clearTimeout(settle.current), [])

  const onScroll = () => {
    const el = ref.current
    if (!el) return
    const i = Math.min(values.length - 1, Math.max(0, Math.round(el.scrollTop / ITEM)))
    setCenter(i)
    window.clearTimeout(settle.current)
    settle.current = window.setTimeout(() => {
      if (touched.current && values[i] !== value) onChange(values[i])
    }, 140)
  }

  const touch = () => {
    touched.current = true
  }

  return (
    <div className="wheel" role="listbox" aria-label={label}>
      <div
        ref={ref}
        className="wheel-scroll"
        onScroll={onScroll}
        onPointerDown={touch}
        onTouchStart={touch}
        onWheel={touch}
      >
        {values.map((v, i) => (
          <button
            key={v || 'none'}
            type="button"
            role="option"
            aria-selected={i === center}
            className={`wheel-item${i === center ? ' is-center' : ''}`}
            onClick={() => {
              touch()
              ref.current?.scrollTo({ top: i * ITEM, behavior: 'smooth' })
              onChange(v) // even the middle row: it may be a suggestion, not yet chosen
            }}
          >
            {format(v)}
          </button>
        ))}
      </div>
    </div>
  )
}
