# CHRONOVA V2

CHRONOVA is a premium all-in-one clock and time management application featuring an interactive circular analog clock, alarms, countdown timers, precision stopwatch, world clocks, Pomodoro focus sessions and customizable clock experiences.

## Features

- Interactive circular analog clock with multiple faces and hand styles
- 12-hour and 24-hour time formats
- Alarms with repeat schedules, snooze, dismiss, history and multi-tab synchronization
- Multiple countdown timers with absolute deadlines and completion notifications
- Precision stopwatch with laps, session history and CSV export
- World clocks with timezone and daylight-saving support
- Pomodoro focus sessions with configurable work and break cycles
- Ambient display, fullscreen mode and optional Wake Lock
- Dark/light themes, reduced-motion support and responsive layouts
- Installable PWA with offline shell caching

## Technology stack

- React 19 and TypeScript
- Vite 7
- Zustand persisted state
- Tailwind CSS 4
- Framer Motion
- Vitest and React Testing Library
- Playwright and Axe
- GitHub Actions

## Local development

Requirements: Node.js 22 or newer and npm.

```powershell
npm ci
npm run dev
```

The development server uses Vite's default local address.

## Quality commands

```powershell
npm run lint
npm run typecheck
npm run test
npm run test:e2e
npm run build
npm run check
```

Run `npm run build` before `npm run test:e2e`.

## Environment variables

CHRONOVA has no required runtime environment variables. Copy `.env.example` only when adding a future public Vite setting:

```powershell
Copy-Item .env.example .env.local
```

Never put private credentials, API keys or access tokens in `VITE_` variables. Vite exposes all `VITE_` values to browser code.

## Vercel deployment

The repository includes `vercel.json` for Vite build settings, SPA fallback routing, PWA headers and service-worker cache control.

Vercel configuration:

- Framework preset: Vite
- Install command: `npm ci`
- Build command: `npm run build`
- Output directory: `dist`
- Root directory: `./`
- Production branch: `main`

No environment variables are required for the current application.

## Browser and alarm limitations

CHRONOVA can ring alarms while the application is open and the browser tab is active or in the background. A normal browser application cannot guarantee alarms when the browser is completely closed or the operating system suspends the device. Keep a separate backup alarm for critical events.

Notification actions, service-worker registration, fullscreen, audio autoplay and Wake Lock depend on browser support, secure-context requirements and user permission settings.

## PWA behavior

- The manifest and icons are served from `/manifest.webmanifest` and `/icon-*`.
- The service worker is registered only in production, secure contexts.
- The service worker caches the offline application shell and uses a versioned cache.
- The worker does not schedule alarms; it handles notification actions and offline loading.

## Repository

GitHub: https://github.com/MUNNAMOMIN369/CHRONOVA-V2
