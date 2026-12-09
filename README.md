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
