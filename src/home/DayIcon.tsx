/** Line drawings for the day buttons: a peach for lower body, a flexed arm for upper. */

const common = {
  viewBox: '0 0 64 64',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2.2,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
}

export function PeachIcon() {
  return (
    <svg {...common} className="day-icon">
      <path d="M32 20C25 12 9 15 9 33c0 14 11 23 23 23s23-9 23-23c0-18-16-21-23-13Z" />
      <path d="M32 20c-4 8-5 19-1 29" opacity="0.7" />
      <path d="M32 20c0-5 1-9 4-12" />
      <path d="M35 11c4-6 12-7 17-4-3 6-11 8-17 4Z" />
    </svg>
  )
}

export function ArmIcon() {
  return (
    <svg {...common} className="day-icon">
      <path d="M6 42C8 30 14 20 23 20c8 0 12 6 13 13l3-8c-4-1-6-5-5-10 1-5 5-8 10-8 6 0 11 3 11 9 0 3-1 5-3 7 1 10 0 20-6 27-10 4-28 3-40 2" />
      <path d="M36 13c3 0 5 1 5 3M35 19c3 0 5 1 5 3" opacity="0.7" />
      <path d="M17 30c3-3 8-3 11 0" opacity="0.6" />
    </svg>
  )
}

export function SnowflakeIcon() {
  return (
    <svg {...common} className="day-icon">
      <path d="M32 8v48M11 20l42 24M11 44l42-24" />
      <path d="M26 12l6 5 6-5M26 52l6-5 6 5M10 28l8-2-2-8M54 36l-8 2 2 8M10 36l8 2-2 8M54 28l-8-2 2-8" />
    </svg>
  )
}

export function DayIcon({ name }: { name: string }) {
  const n = name.toLowerCase()
  if (/lower|leg|glute|booty/.test(n)) return <PeachIcon />
  if (/upper|arm|push|pull|chest|back|shoulder/.test(n)) return <ArmIcon />
  return <SnowflakeIcon />
}
