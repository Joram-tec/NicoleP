# Nicole — my love, my rhythm

A private, installable period and cycle tracker made as a gift. It uses plain HTML, CSS, and vanilla JavaScript modules: no framework, build step, account, or required backend. Cycle dates, check-ins, settings, and note history stay in browser storage on the device.

## Features

- A private entry screen, a personal dedication, and first-run cycle setup.
- Cycle-phase estimates, a 12-month calendar, daily logs, symptom support, and simple history insights.
- Relationship anniversaries, monthsaries, milestones, birthday mode, and an “Our story” card, all computed from the configured dates.
- Daily notes assembled from phase-aware, mood-aware writing, plus optional date-specific notes in `notes.json`.
- Optional notifications and installable PWA support with offline caching and a tap-to-refresh update notice.
- Local JSON backup and restore. The app does not sync data between devices.

Cycle and fertile-window predictions are estimates, not medical advice or contraception. The entry code is only a friendly screen, not encryption or account security.

## Personalise `config.js`

- `HER_NAME` and `FROM_NAME` are the names shown in the app.
- `RELATIONSHIP_START` is the relationship start date (`YYYY-MM-DD`). Anniversary, monthsary, and milestone dates are calculated from it; do not hardcode duration counts elsewhere.
- `DEDICATION_CORE` is the permanent message in the rotating dedication. Edit `DEDICATION_VARIATIONS` for additional rotating paragraphs.
- `BIRTHDAY` and `UNLOCK_CODES` set the birthday and the three accepted entry codes.
- `NOTE_OPENERS`, `NOTE_BODIES`, `NOTE_DETAILS`, and `NOTE_CLOSERS` make up generated daily notes. Keep the `{name}`, `{from}`, `{day}`, `{daysTogether}`, `{monthsTogether}`, `{yearsTogether}`, `{daysToBirthday}`, `{timeOfDay}`, and `{weekday}` placeholders as needed.
- `LOVE_NOTES` supplies fallback writing if a generated phase pool is empty.
- `AI_ENDPOINT` is empty by default, so AI notes and their Settings toggle are hidden. Keep it empty unless you have deployed and reviewed your own compatible endpoint.

## Adding fresh notes

Edit [`notes.json`](./notes.json) on github.com: open the file, select the pencil icon, add or change a `dated` (`YYYY-MM-DD`) note, a `yearly` (`MM-DD`) note, or an `extra` note, then choose **Commit changes**. Notes are fetched network-first and normally update in about a minute after the Pages deployment finishes. A dated note takes precedence over a yearly note; both take precedence over generated writing for that day.

## Optional AI notes

AI notes are dormant unless `AI_ENDPOINT` is non-empty and the user turns on the toggle in Settings. To use them later, deploy and review a compatible Cloudflare Worker, then put its HTTPS URL in `AI_ENDPOINT` in `config.js` and deploy the site. The app sends only time of day, weekday, cycle phase, mood, days together, and special-day type after the user taps **Another note**. It never sends names, period dates, symptoms, or written notes. Requests time out after six seconds and fall back to an on-device generated note.

## Run and test locally

From the repository folder, start Python's static server:

```powershell
python -m http.server 8000
```

Open `http://localhost:8000/`. To test the GitHub Pages sub-path, start the server from the repository's parent folder and open `http://localhost:8000/NicoleP/`. Service workers require `localhost` or HTTPS.

Run all unit tests with Node.js:

```powershell
npm test
```

The app's images are already generated. If you edit the rose artwork, regenerate the PNG icons on Windows with:

```powershell
.\scripts\generate-icons.ps1
```

## Install on a phone

**iPhone:** Open `https://joram-tec.github.io/NicoleP/` in Safari. Tap **Share** (the square with the upward arrow), choose **Add to Home Screen**, then tap **Add**. Open Nicole from the new home-screen icon. The Safari page also shows a small reminder with these steps.

**Android:** Open the link in Chrome. Tap **Add app** when the install button appears. If it does not, open Chrome's three-dot menu, choose **Install app** or **Add to Home screen**, and confirm.

## Deployment

The `main` branch deploys to GitHub Pages through [`.github/workflows/pages.yml`](./.github/workflows/pages.yml). The workflow runs the unit tests and publishes the static files. In the repository's Pages settings, use **GitHub Actions** as the build source. The app is hosted beneath `/NicoleP/`, so the manifest, assets, and service worker use relative paths. Bump `CACHE_NAME` in `sw.js` when changing the offline shell.

## Notes and limitations

- Everything is stored locally in the browser; it does not sync. Use **Settings → Export backup** and keep the JSON file private.
- Notifications are permission-based and checked when the app opens. Delivery while it is closed is browser/device dependent and is not guaranteed; they work best when installed.
- Google Fonts load while online, with system-font fallbacks offline.
- Use `https://joram-tec.github.io/NicoleP/#birthday-test` or `https://joram-tec.github.io/NicoleP/#anniversary-test` after unlocking to preview either celebration.
