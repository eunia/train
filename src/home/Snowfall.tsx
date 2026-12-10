/** Snowflakes drifting down over the home screen. Decorative only. */

const FLAKES = 22

/** Deterministic 0..1 values so the layout is stable between renders. */
function rand(i: number, salt: number) {
  const x = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453
  return x - Math.floor(x)
}

function Flake() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round">
      <path d="M12 2v20M3.3 7l17.4 10M3.3 17L20.7 7" />
      <path d="M9.5 3.8L12 6l2.5-2.2M9.5 20.2L12 18l2.5 2.2M3 10.6l3.2-.6-1-3.2M21 13.4l-3.2.6 1 3.2M3 13.4l3.2.6-1 3.2M21 10.6l-3.2-.6 1-3.2" />
    </svg>
  )
}

export function Snowfall() {
  return (
    <div className="snowfall" aria-hidden="true">
      {Array.from({ length: FLAKES }, (_, i) => {
        const size = 7 + rand(i, 1) * 11
        const style = {
          left: `${rand(i, 2) * 100}%`,
          width: size,
          height: size,
          opacity: 0.35 + rand(i, 3) * 0.45,
          animationDuration: `${14 + rand(i, 4) * 14}s, ${4 + rand(i, 5) * 4}s`,
          animationDelay: `${-rand(i, 6) * 28}s, ${-rand(i, 7) * 8}s`,
        }
        return (
          <span key={i} className="flake" style={style}>
            <Flake />
          </span>
        )
      })}
    </div>
  )
}
