// Beeps via Web Audio. iOS only lets audio start from inside a user gesture,
// so call unlockAudio() from a tap handler (the timer's Start button does).
// Note: on iPhone, Web Audio follows the silent switch.

type Ctor = typeof AudioContext
let ctx: AudioContext | null = null

export function unlockAudio(): void {
  if (!ctx) {
    const AC: Ctor | undefined = window.AudioContext ?? (window as unknown as { webkitAudioContext?: Ctor }).webkitAudioContext
    if (!AC) return
    ctx = new AC()
  }
  if (ctx.state !== 'running') void ctx.resume()
  // Play a silent buffer: required by older iOS to fully unlock output.
  const src = ctx.createBufferSource()
  src.buffer = ctx.createBuffer(1, 1, 22050)
  src.connect(ctx.destination)
  src.start()
}

function tone(freq: number, ms: number, delayMs = 0, gain = 0.6): void {
  if (!ctx || ctx.state !== 'running') return
  const t0 = ctx.currentTime + delayMs / 1000
  const t1 = t0 + ms / 1000
  const osc = ctx.createOscillator()
  const amp = ctx.createGain()
  osc.type = 'square'
  osc.frequency.value = freq
  amp.gain.setValueAtTime(0, t0)
  amp.gain.linearRampToValueAtTime(gain, t0 + 0.01)
  amp.gain.setValueAtTime(gain, t1 - 0.02)
  amp.gain.linearRampToValueAtTime(0, t1)
  osc.connect(amp).connect(ctx.destination)
  osc.start(t0)
  osc.stop(t1)
}

function vibrate(pattern: number | number[]): void {
  // Not supported on iPhone; harmless no-op there.
  navigator.vibrate?.(pattern)
}

export const cues = {
  countdown(): void {
    tone(880, 120, 0, 0.35)
    vibrate(80)
  },
  work(): void {
    tone(1320, 500)
    vibrate(400)
  },
  rest(): void {
    tone(660, 500)
    vibrate([150, 100, 150])
  },
  done(): void {
    tone(1320, 180)
    tone(1320, 180, 260)
    tone(1760, 600, 520)
    vibrate([200, 100, 200, 100, 500])
  },
}
