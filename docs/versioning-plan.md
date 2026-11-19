# Versioning plan (Release step 2 in TODO.md)

Status: planned 2026-11-19, not built yet. Build one step at a time, one commit per step.

## Context

Format work (step 1) is done. Step 2 makes releases visible and safe before the first tag: Vercel
must not deploy code that fails `npm run check`; the app shows its version; a changelog is readable
in Settings; installed copies learn about a new version and offer a reload, only while the metronome
is stopped.

Today `package.json` is `0.0.0`, `__APP_VERSION__` is already injected (`vite.config.ts`,
`src/env.d.ts`, `APP_VERSION` in `src/storage/format.ts`), and `public/sw.js` has a hand-written
`VERSION = 'v1'` that never changes, so the browser never sees a new service worker.

How updates work today: `sw.js` serves documents network-first and assets stale-while-revalidate,
with `skipWaiting` + `clients.claim`. A reload while online already gets the new build; what's
missing is telling a running page that a new version exists.

## Decided

- The update notice is a **neutral** banner: same place and size as today's banner, normal panel
  colours instead of warning red, with a Reload button. No mock needed.
- Settings shows the build id next to the version: "Version 0.1.0 (abc1234)"; "local" in own builds.
- The changelog is written by hand for users; commit messages stay developer-facing.

## Steps

Each ends with `npm run check`, `npm run build`, an `AGENTS.md` update and a `TODO.md` tick.

### 2.1 Build runs the check

- `package.json`: `"build": "npm run check && vite build"`. Vercel's default build command is
  `npm run build`, so a type error stops the deploy. Vercel installs devDependencies, so
  svelte-check and tsc are available.

### 2.2 Version in Settings and in the service-worker cache

- `vite.config.ts`: a small inline plugin that emits `version.json` (`{ "version": "<pkg.version>" }`)
  into the build. Also define `__APP_BUILD__` = first 7 characters of
  `process.env.VERCEL_GIT_COMMIT_SHA` (Vercel sets it), else `'local'`; declare it in `src/env.d.ts`.
- `src/main.ts`: register `/sw.js?v=<APP_VERSION>`. A new version is a new script URL, so the browser
  installs a new worker. The dev cleanup deletes all caches (not only `cliknoet-` ones).
- `public/sw.js`: read the version from `new URL(self.location).searchParams.get('v')`; cache names
  `mtr-<version>-shell` / `mtr-<version>-assets` (the existing activate step already deletes other
  caches). `/version.json` always goes to the network, never cached.
- `SettingsScreen.svelte` About: replace "Development build." with "Version 0.0.0 (abc1234)".

### 2.3 Changelog in Settings

- New `CHANGELOG.md` at the root: `## Unreleased` on top, then `## 0.1.0 (2026-11-20)` headings with
  `- ` bullets. Seed it with what exists today as the first entry.
- `SettingsScreen.svelte`: a folded "What's new" section (the same `PracticeSection`-without-switch
  pattern as Presets; open state in `mtr.device` via `loadSettingsOpen` / `saveSettingsOpen`),
  rendering the file imported with Vite's `?raw`. A tiny parser (headings and bullets only, no
  dependency) turns it into `{ version, date, items[] }[]`; `## Unreleased` is hidden in production.

### 2.4 "New version ready" notice

- `src/storage/format.ts`: `isNewerVersion(a, b)` (numeric `x.y.z` compare), next to `APP_VERSION`.
- `App.svelte`: in production only, fetch `/version.json` (`cache: 'no-store'`) on start, when the tab
  becomes visible again, and every 30 minutes; if it's newer than `APP_VERSION`, set `ui.update`.
- Shown only while stopped: "Version X is ready." with a **Reload** button (`location.reload()`)
  next to the ×. If it arrives while playing, it waits until Stop. Dismiss hides it until the next start.
- `Banner.svelte` takes props instead of reading `ui.banner` itself: `text`, `tone: 'warn' | 'info'`,
  optional `action: { label, run }`, `onDismiss`. `App.svelte` renders the warning banner
  (`ui.banner`) as before and the update banner from a separate `ui.update` field (added to `Ui` in
  `ctrl.ts`), so a warning and an update never overwrite each other. `info` uses the `--surface`,
  `--text` and `--line-hi` tokens from `app.css`.
- After the reload: `mtr.device` keeps `lastSeenVersion`; when the app starts on a newer version than
  that, one banner "Updated to X. See What's new in Settings." and the What's new section starts open.

## Release process (to document in AGENTS.md, done by hand per release)

1. Move the `## Unreleased` items under `## X.Y.Z (date)` in `CHANGELOG.md`.
2. Set `"version"` in `package.json`.
3. Commit `chore(release): vX.Y.Z`, then `git tag vX.Y.Z`.
4. Push with tags; Vercel deploys from master.

## Verification

- `npm run check`; `npm run build` fails when a type error is introduced on purpose (then reverted).
- `dist/version.json` exists; the bundle contains the version; `sw.js` is registered with `?v=`.
- A script runs the changelog parser on a sample file and `isNewerVersion` cases
  (0.0.0 < 0.1.0 < 0.1.1 < 0.10.0).
- Browser (`npm run preview`): Settings shows the version and What's new. Bump `package.json`,
  rebuild, return to the tab: the banner with Reload shows only while stopped. After Reload, the
  "Updated to" banner shows once. DevTools → Application shows only `mtr-<version>-*` caches.
