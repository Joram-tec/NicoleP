# Nicole — my love, my rhythm

A private, installable period and cycle tracker made as a gift for Nicole. It is a plain HTML, CSS, and JavaScript app: no account, framework, backend, or build step. Cycle dates, daily check-ins, settings, and reminders stay in the browser storage on the device where the app is used.

## Personalise the gift

Edit [`config.js`](./config.js) before deployment:

- `HER_NAME` and `FROM_NAME` set the names used in the app.
- `DEDICATION_TEXT` is the first-run letter; replace it with your own words.
- `BIRTHDAY` and `UNLOCK_CODES` set the birthday and the private entry codes.
- `LOVE_NOTES` contains separate `period`, `luteal`, `fertile`, `follicular`, and `general` groups. Add or edit notes using `{name}` and `{from}` where you want the names inserted.
- `BIRTHDAY_MESSAGE` is the longer birthday letter.

Keep the unlock codes personal rather than sharing them publicly. The code only hides the app on the current browser session; it is not encryption or account security.

## Run locally

From the repository folder, start Python's static server:

```powershell
python -m http.server 8000
```

Open `http://localhost:8000/`. To check the project-site sub-path behavior, start the same server from the repository's parent folder and open `http://localhost:8000/NicoleP/`. The service worker requires `localhost` or HTTPS.

Run the prediction and date tests with Node.js:

```powershell
node --test prediction-engine.test.mjs
```

Regenerate the PNG app icons on Windows after changing the rose artwork:

```powershell
.\scripts\generate-icons.ps1
```

## Install on a phone

**iPhone (Safari):** Open the live link in Safari, tap **Share** (the square with the upward arrow), choose **Add to Home Screen**, then tap **Add**. Launch Nicole from the new home-screen icon.

**Android (Chrome):** Open the live link in Chrome and tap **Add app** when Nicole offers it. If that prompt is not shown, open Chrome's three-dot menu and choose **Install app** or **Add to Home screen**, then confirm.

The app also works in a browser without installation. iOS home-screen installation is offered with a small Safari-specific hint; Android uses the browser's install prompt when available.

## Deploy

The `main` branch is deployed to GitHub Pages by [`.github/workflows/pages.yml`](./.github/workflows/pages.yml). It runs the date tests and publishes the repository's static files using the Pages artifact and deploy actions. The repository must have GitHub Pages configured with **GitHub Actions** as its build source.

Paths in the app and PWA manifest are relative so the app works from the `/NicoleP/` project-site sub-path. The service worker uses versioned caches; increment `CACHE_NAME` in `sw.js` when changing the offline shell so installed copies receive the update.

## A few gentle notes

- Predictions use reported period starts and average cycle lengths. They are estimates, not medical advice or contraception.
- Notifications are optional and permission-based. This static app checks for expected-period reminders when opened; delivery while it is closed depends on the device and browser and is not guaranteed.
- Data is local to the browser on one device. It does not sync. Use **Settings → Export backup** to keep a private JSON copy and **Import backup** to restore it.
- The fonts are fetched from Google Fonts when online; the app falls back to system fonts offline.
- Use `https://joram-tec.github.io/NicoleP/#birthday-test` after unlocking to preview birthday mode.
