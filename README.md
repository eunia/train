# Train

React + Vite + TypeScript PWA for following a trainer's workout sheet at the gym.

```bash
npm install
npm run dev       # local dev server
npm run build     # production build in dist/ (also generates the service worker)
npm run preview   # serve the build (service worker active)
npm test          # unit tests
```

## How it works

- **Home** is where you pick the week and Lower/Upper, and holds settings, the
  videos playlist and copying a day's log. Once you start, the workout screen
  shows only the block cards (swipe between them), a back button and Spotify.
  Reopening the app within 3 hours goes straight back into the workout.
- **Import sheet** opens the file picker for an `.xlsx`. The file is read on the
  device (`src/xlsx/readXlsx.ts`, using `fflate` to unzip and the browser's
  `DOMParser` for the XML). Nothing is uploaded.
- `src/routine/parseRoutine.ts` turns the workbook into a routine:
  month (tab) → week → day (Lower/Upper) → block (Prep, Main Move, Accessory,
  Condi), each block with its text, coach notes, client notes, extra notes and
  links. See the comment at the top of that file for the expected layout and
  `src/routine/types.ts` for the model.
- The routine is stored in IndexedDB (`src/storage/db.ts`), so the app works
  offline. Every week/day/block has a stable key built from the week's start
  date, the day name and the block kind (e.g. `2026-01-05/lower/main-move`).
  Re-importing replaces only the routine record, so data stored against those
  keys later (logged results) survives.
- The service worker (`build/sw-template.js`, filled in by `build/swPlugin.ts`)
  precaches every built file on install and versions its cache by content hash.

## Logging

- Each card has a **Log** section: set rows (weight with lb/kg, reps), optional
  time / rounds+reps / distance / result fields, notes, and **Copy for sheet**.
  Row count defaults from the text ("(4 sets)", "3 Rounds", "Every 2:00 X 8:00").
- Logs live in a separate IndexedDB database, `train-data` (`src/storage/dataDb.ts`),
  keyed by the stable block key, with a snapshot of the block. Importing a sheet
  never touches it. Changes are saved as you type, with a localStorage
  write-ahead journal so nothing is lost if the app is killed mid-save.
- **Last time** (`src/logging/history.ts`) matches by normalised exercise name
  (`src/logging/exercise.ts`): app logs first, then the sheet's Client Notes,
  then Coach Notes cells that are only numbers. No exact match → closest one,
  labelled "similar".
- **Settings → Export/Import backup**: JSON of all logs and timer setups
  (`timerSetups` store), merged by key on import, newest wins.

## Tests

`src/routine/parseRoutine.test.ts` runs against a small synthetic workbook
built in memory.

`src/routine/parseRoutine.realFile.test.ts` runs against a real trainer
workbook. Real workbooks contain personal data, so they are **never committed**
(`*.xlsx` and `test-fixtures/` are gitignored). To run those tests, copy the
workbook to `test-fixtures/routine.xlsx` or set `TRAIN_ROUTINE_XLSX` to its
path; without it they are skipped.

## Install on iPhone

Serve the build over HTTPS, open it in Safari, then Share → **Add to Home Screen**.
It launches full-screen (standalone) with the Train icon and dark status bar.

## Timer

`src/timer/` is the timer itself: a framework-free engine (`engine.ts`) that
derives time from the clock (so it stays right when the phone locks), a React
hook (`useTimer.ts`) and the full-screen `TimerScreen`. Types: `countdown`,
`emom` (every X for Y), `amrap`, `work-rest`, `for-time` (stopwatch) and
`tabata`, all from a small config in seconds; see `src/timer/types.ts`.

`src/timerSetups/` connects it to the cards:

- Each card shows its timers as big Start buttons, with **Set timer** to open
  a picker (types, mm:ss steppers and presets; several named timers per
  block). Starting a timer runs the get-ready countdown (10 s, or 5 / 3 from
  the picker) and returns to the card when it ends.
- Before a block has saved timers, it offers the timers saved on a similar
  block in another week (same timing line, or mostly the same exercises), or
  else the ones implied by the trainer's text (`detect.ts`: "Every 2:00 X
  8:00", "EMOM 6", "AMRAP12", "2:00 on/ 1:00 off", "for time", and timed lines
  like "1:00 treadmill").
- Setups are stored on the phone per stable block key (IndexedDB
  `train-data`/`timerSetups`), so they survive re-importing the sheet, and are
  included in the backup.
- When an AMRAP ends, the rounds counted with **+1 Round** go into the log's
  Rounds field; a stopwatch's time goes into Time. Both stay editable.
