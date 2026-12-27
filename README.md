# Gym Log

A workout log and food diary for one person. It runs in the phone's browser, works offline, and keeps all logs on the phone. No login, no server, no cost.

## Run it

Needs Node 22 or newer.

```bash
npm ci
npm run dev        # http://localhost:5173/gym-log/
npm run typecheck
npm run lint
npm test           # logic and database
npm run e2e        # full workout and food day at 390 px, offline
```

The browser test uses `/usr/bin/brave-browser` if it exists. Otherwise run `npx playwright install chromium` once.

## Deploy

Every push to `main` runs all checks, then publishes to GitHub Pages. If a check fails, the old version stays online.

First-time setup:

1. Create a public GitHub repository called `gym-log` and push this code to `main`.
2. Open **Settings > Pages** and set **Source** to **GitHub Actions**.
3. Open **Actions**, choose **Check and deploy**, and run it.

If the repository has another name, change `base` in `vite.config.ts` and the icon links in `index.html`. Do not change the site address after you start logging: logs belong to the address.

## Install on Android

1. Open the site in Chrome while online.
2. Tap the menu, then **Add to Home screen** or **Install app**.
3. Open Gym Log from the home screen once while online. After that it works in airplane mode.
4. In **Settings**, check that storage says "Protected". Turn on the background rest alert if you want it.

## Updates

When a new version is ready, a bar appears on top. Tap **Update**. It does not appear during a workout, and updates keep all logs.

## Your data

Logs are in IndexedDB on the phone and are never sent anywhere. Clearing the browser's site data deletes them, and uninstalling the app can too. **Backup and restore are not built yet**, so there is no second copy.

## Code

- `src/coach/`: coaching logic as pure functions
- `src/food/`: nutrition maths, search and recent foods as pure functions
- `src/db/`: tables, seed program, starter foods and every change to the data
- `src/lib/dates.ts`: all date logic, in Asia/Kolkata
- `src/screens/`, `src/ui/`: the interface

To change the database, add a new `version()` in `src/db/db.ts`. Never edit a released one.
