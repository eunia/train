# Train

React + Vite + TypeScript PWA.

```bash
npm install
npm run dev       # local dev server
npm run build     # production build in dist/
npm run preview   # serve the build (service worker active)
```

## Install on iPhone

Serve the build over HTTPS, open it in Safari, then Share → **Add to Home Screen**.
It launches full-screen (standalone) with the Train icon and dark status bar.

The service worker (`public/sw.js`) only registers in production builds.
Bump `CACHE` in it when you want clients to drop old cached files.

## Timer

`src/timer/` holds the workout timer: a framework-free engine (`engine.ts`),
a React hook (`useTimer.ts`) and the full-screen `TimerScreen`. Start one
from anywhere with a small config (times in seconds):

```tsx
import { TimerScreen } from './timer'

<TimerScreen config={{ type: 'work-rest', work: 120, rest: 60, rounds: 5 }} onExit={close} />
```

Types: `amrap` (`duration`), `for-time` (optional `cap`), `emom` (`rounds`,
`interval` default 60), `tabata` (defaults 20/10 × 8), `work-rest`
(`work`, `rest`, `rounds`). All accept `prep` (get-ready seconds, default 10)
and `label`. See `src/timer/types.ts`.

Try it at `/timer-demo` (temporary). To open the dev server on a phone on the
same Wi-Fi: `npm run dev -- --host`, then visit the Network URL it prints.

```bash
npm test          # engine tests (node --test)
```
