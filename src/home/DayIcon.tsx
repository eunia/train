/** Fine-line gym icons for the day buttons: a kettlebell for lower body, a dumbbell for upper. */

const common = {
  viewBox: '0 0 64 64',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.6,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
}

export function KettlebellIcon() {
  return (
    <svg {...common} className="day-icon">
      <path d="M21.5 31C19 22 21 10 32 10s13 12 10.5 21" />
      <path d="M27 29c-1-6 1-12 5-12s6 6 5 12" />
      <path d="M21 52a15 15 0 1 1 22 0Z" />
    </svg>
  )
}

export function DumbbellIcon() {
  return (
    <svg {...common} className="day-icon">
      <g transform="rotate(-35 32 32)">
        <path d="M19 32h26" />
        <rect x="12" y="20" width="7" height="24" rx="2" />
        <rect x="6" y="25" width="6" height="14" rx="2" />
        <rect x="45" y="20" width="7" height="24" rx="2" />
        <rect x="52" y="25" width="6" height="14" rx="2" />
      </g>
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
  if (/lower|leg|glute|booty/.test(n)) return <KettlebellIcon />
  if (/upper|arm|push|pull|chest|back|shoulder/.test(n)) return <DumbbellIcon />
  return <SnowflakeIcon />
}
