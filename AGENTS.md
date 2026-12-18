# vamp — agent guide

A browser metronome for drummers. Swipe to scrub tempo, tap tempo, editable beat
grids, subdivisions, tempo ramps, mute patterns, and duration limits.
Client-only SPA (no backend, no network), installable as a PWA. Mobile-first,
dark, single-screen.

## Commands

Node 20.19+ or 22.12+ (Vite 8); the repo uses `package-lock.json`, so use npm.

- Install deps: `npm install`
- Dev server: `npm run dev`
- Production build: `npm run build` (runs `check` first, so a type error stops the deploy)
- Preview build: `npm run preview`
- Type/lint gate: `npm run check` (svelte-check + tsc). Run this after any change.
- Release: `npm run release patch|minor|major` (commits and tags, never pushes; see Releases).

There is no test suite. `npm run check` is the verification gate.

## Git workflow

- `preview` is the long-lived test branch and `master` is production. Work goes
  `feat/…` or `fix/…` (from `preview`) -> `preview` -> `master`.
- Features and fixes each get their own branch: one branch per piece of work, one commit per step,
  Conventional Commits. Docs-only changes (`TODO.md`, plans in `docs/`, `AGENTS.md`) need no branch and
  are committed straight to `preview`. A step's doc updates (`AGENTS.md`, `TODO.md`, `CHANGELOG.md`) go
  in its own commit, not a later one.
- Nothing is committed straight to `master`: it only moves by `git merge --ff-only preview`, so
  everything on `preview` ships together.
- Push `master` only as part of a release: its tip is always a tagged version.
- An urgent fix that can't wait for `preview` branches from `master`, is released by hand (the script
  only runs on `preview`) and merged into `master`, then `master` is merged into `preview`.
- Production is vamp.ishto.me on Cloudflare (`wrangler.jsonc`: `dist/` as static assets, single-page
  fallback). Cloudflare also builds every other pushed branch with `wrangler preview`, which needs the
  `previews` block in `wrangler.jsonc`. A preview has its own URL, storage and service worker, so
  production data is never touched. Test on `preview`, above all changes to storage, sharing or updates;
  keep work branches local unless they need their own preview.
- Push only when asked.

## Stack

- Svelte 5 (runes: `$state`, `$derived`, `$effect`, `$props`) + TypeScript + Vite.
- Web Audio API for click synthesis; a Web Worker for look-ahead scheduling.

## Layout

Domain logic is pure and lives in `src/domain/`. Infrastructure sits at the edges.

- `src/App.svelte` — composition root: owns the single `appState`, audio unlock,
  library ops, and wires the clock; exposes everything to screens as a `Ctrl`
  (`src/lib/ctrl.ts`: `state`, `ui`, `view`, `act`, `deck`) via Svelte context.
- `src/domain/` — pure logic, no I/O:
  - `state.ts` — `AppState` shape and `DEFAULT_STATE`.
  - `constants.ts` — `BeatState`, beat/click limits (`MAX_BLOCKS` = 16, `MAX_CLICKS` = 13).
  - `beatGrid.ts` — `Beat` (`{ state, clicks: boolean[] }`) and immutable grid ops
    (immutability contract: return new arrays/objects).
  - `timeSignatures.ts` — presets (`{ name, grid }`: a named exact bar, 0-8, user-edited;
    `DEFAULT_PRESETS` are the eight built-in meters) and their list ops/validation,
    `meterLabel` (preset name while the pattern still matches, else "n beats").
  - `practice.ts` — ramp + mute + ladder + duration + auto-advance bundle saved with songs.
  - `subdivisionLadder.ts` — pure `ladderClicks(ladder, barIndex)` and the ladder's text/validation.
  - `library.ts` — `Song`, `Album`, `Library` (loose songs + albums), validation,
    import helpers.
  - `bpm.ts` — clamp + Italian tempo marks.
  - `tempoRamp.ts`, `mutePattern.ts`, `duration.ts`, `sounds.ts`.
  - `changelog.ts` — `parseChangelog` (`##` headings and `- ` bullets only) and `sortReleases` for What's new.
- `src/audio/clock.ts` — `MetronomeClock`: Web Audio scheduling + callbacks.
- `src/audio/scheduler-worker.ts` — worker ticker that drives look-ahead.
- `src/storage/format.ts` — pure: `SCHEMA`, the `{ v, app, at, data }` wrapper, migrations.
- `src/storage/persistence.ts` — localStorage load/validate/save + precedence.
- `src/storage/url.ts` — encode/decode the live-config URL `?b=&g=&c=&k=`.
- `src/storage/share.ts` — `#s=` song/album share links.
- `src/storage/backup.ts` — backup/export files and reading pasted import text.
- `src/lib/` — screens, one per bottom tab (`DeckScreen`, `PracticeScreen`, `LibraryScreen`,
  `SettingsScreen`), plus their parts and helpers.
- `src/app.css` — theme tokens (CSS vars) and responsive size tokens.

Other docs: `DESIGN.md` (visual system, tokens, component specs), `PRODUCT.md` (users,
purpose, principles), `TODO.md` (open work), `CHANGELOG.md` (user-facing release notes, shown in the app).

Non-core: `.impeccable/` is design-tool state.

## Core mechanics (stable contracts)

### Timing pipeline

`MetronomeClock` schedules clicks ahead of `ctx.currentTime` using a look-ahead
window. A Web Worker posts `tick` every ~25ms, and each tick schedules any beats
falling inside the window. The worker is required because main-thread timers and
`requestAnimationFrame` are throttled/paused in background tabs, which would
starve the look-ahead queue and cause drift or silence. Do not replace the worker
with main-thread timing.

Per beat: `beatTime = 60 / bpm`; each beat is divided into its own
`beat.clicks.length` clicks (1-13), and `clicks[i] === false` mutes click `i`. Only the
first click of a beat uses the beat's `BeatState` sound; the rest are `normal`.
`silent` beats play nothing. Mute, ramp, and duration are evaluated at bar
boundaries.

BPM always counts beats (one bar cell). There is no pulse: the time-signature label is
derived (`meterLabel`) and never changes speed. Accent groups (`2+2+3`) are just which
beats are `accent`. A count-in (`setCountIn`, 0-2 bars) plays before bar 1 and is not a
bar; random gap click decides audible/silent once per bar; ramps can step every N bars;
`onFinish` fires when a duration limit ends (auto-advance).

Subdivision ladder: `from`/`to` (1-13 clicks per beat) stepped every `every` bars, then `stay` on the
last step, `repeat` from the first, or `bounce` back down. While it is on, every beat of the bar plays
the step's click count, all clicks sounding (a beat's own count and muted clicks are ignored); the beats,
their sounds and the meter stay. The count-in plays the bar as it is. The step depends only on the bar
index (`ladderClicks`), so the clock keeps no run state. The clock passes the step to `onBeat`; it is shown
as `ui.ladderClicks` in the Deck's bar cells (`BarModel.ladderClicks`) and never written to the grid.

Tempo ramp: there is no start tempo. A run starts from the Deck BPM at Play and moves
towards the goal (`rampGoal`: `targetBpm` up or down, or `BPM_MAX` when `toMax` is "No limit"). `unit: 'bars'` steps
`step` BPM (a whole number, 1-20) after every `every` bars; `unit: 'sec'` moves `step` BPM per `every` seconds,
applied at bar boundaries as `step * barSeconds / every`. `then` says what happens at the goal: `stay`
(default), `stop` (the clock stops after one bar there) or `repeat` (back to the start tempo and again;
`nextRamp` in `tempoRamp.ts` is pure and the clock keeps the `RampRun`). `toMax` always stays.
Stopping puts the Deck back on the tempo the run
started from (`rampFromBpm` in `App.svelte`), and a loaded song is compared against that
tempo during a run. The clock keeps the fractional tempo and reports the rounded
value (`setBpm` ignores a value equal to the current rounded tempo).

### Audio unlock (iOS-critical)

Audio only works from a user gesture. `ensureAudio()` must set the iOS
`audioSession` type to `playback`, create the `AudioContext`, play a silent buffer
synchronously, then `resume()`. Calling `resume()` alone is not sufficient on iOS
WebKit. Keep this inside the gesture handler.

### State flow

`App.svelte` owns one reactive `appState` plus the `library`. UI edits mutate it;
`syncClock()` pushes config into the clock. Clock callbacks (`onBeat`, `onBar`,
`onBpmChange`, `onStop`) write back into state. `onBar` also re-runs `syncClock()`.
Volume goes straight to `clock.setVolume`.

Library: `appState.activeSongId` is the song last loaded onto the deck;
`activeAlbumId` is the browsed/containing album (`null` = loose songs). Songs and
albums are referenced by id, never by title. Loading a song copies it onto the
deck; later deck edits do not write back to the song. A song may also hold `bestBpm` and `notes`, set in
its actions panel in the album view (Best tempo with "Use the current tempo", and a notes box). They are
personal: backups keep them, share links never carry them, and loading a song does not touch them.
After a ramp run stops, `App.svelte` (`offerBest`) sets `ui.bestOffer` when a song is loaded, the Deck's bar
still equals the song's, the run's fastest tempo (`rampPeakBpm`, above where it started) beats the song's best,
no tour is running and Settings → Practice → "Offer to save a new best tempo" (`offerBest`, on by default and
saved with the settings; absent in older data means on) is on; an info `Banner` ("Reached 132 BPM on X. Save as its best?") shows it while stopped.
It clears on the next Play, Save or ✕, and survives auto-advance (it names its own song). The song row's ✕ (`unloadSong`) sets
`activeSongId` to null but keeps tempo, bar, playback and the cue album; it turns auto-advance off.

Feedback: there is no toast and no Undo. Deleting saved things (songs, albums, presets, restoring the
default presets) asks first in a confirm `Dialog`; other actions just happen. A result the user needs
(copy, share via clipboard, import) is a short `ui.notice` line under its button, keyed by `notify(key, text)`.
`Banner` takes props (`text`, `tone: 'warn' | 'info'`, optional `action`, `onDismiss`): warnings come
from `ui.banner`, version news from `ui.update`, so neither overwrites the other.

### UI rules

No dropdowns, popovers, drawers or sheets for editing, except one native `<select>` for Settings → Click
sound (`.select` in `app.css`); `<dialog>` only in `Dialog.svelte`
(naming, delete confirmation, text/import) and `WhatsNew.svelte` (reading the changelog). No swipe navigation (it conflicts with the
BPM drag); bottom tabs only. The Deck never scrolls: `DeckScreen` measures content and
gives way in order (presets shrink to thin rows of four, compact controls, scroll as last resort);
presets are never removed. Preset chips are always four to a row, and names (up to 8 chars) shrink to
fit their chip (`.name-chip` / `.name-fit` in `app.css`).
Beats: tap cycles a beat's sound; hold (350 ms) toggles its selection and starts selection mode, in
which taps toggle selection; with nothing selected the click editor edits every beat.
`BarRow` and `ClickEditor` edit a `BarModel` (`ctrl.ts`): `ctrl.deck` (the live bar, default) or a
preset draft from `createDraftBar` (`draftBar.svelte.ts`); both use the same pure grid/selection ops.
Settings edits presets inline: Edit/New opens `PresetEditor` (name, the same bar row and click editor,
Copy the Deck's bar, Delete) and nothing is saved until Accept. The presets section folds like a Practice
section (a `PracticeSection` without the switch); it starts closed and the opened ones are kept per
device in `mtr.device`. "What's new" (Settings → About, and the banner after an update) opens
`WhatsNew.svelte`, a popup (`ui.whatsNew`) that renders `CHANGELOG.md` (imported `?raw`) newest first
(`sortReleases`), the running version headed "Current (…)" in the accent colour; ✕, Escape or a tap
outside closes it. `## Unreleased` shows only in development.
The Deck keeps the BPM readout in the middle: touch size (`--hit`) is set by `DeckScreen` from the
screen size and steps down until the readout is centred (within 15px) and nothing scrolls; short
screens and 16 x 16 bars cannot always be centred. What each screen holds is in `DESIGN.md`.
The Deck tour (`tour.ts` steps as data, `Tour.svelte` overlay) is the only overlay besides `Dialog`: a
scrim with a hole over one real control (`data-tour` names), and the user does the gesture themselves.
The overlay never edits anything; `App.svelte` moves on when a step's `done(now, start)` is true.
It is a sandbox: saving pauses while it runs, and Skip or Done puts back the tempo, bar and preset name.
It auto-starts while `mtr.device.tour` is `'pending'` (set on a true first visit, not on devices from
before it; a share link wins and it waits for the next visit) and Settings → About replays it.

Songs, albums and presets are reordered by dragging a handle (`sortable.ts`, a Svelte action on the
list: rows are `data-sort-item`, the handle `data-sort-handle`). Rows move by `transform` only, and
`onMove(from, to)` runs once the row has settled, so nothing re-renders mid-drag; ↑/↓ on a focused handle
moves one place.
Library is a two-level browser, album list and album view; `ui.libraryAlbum` says which shows and
the browsed album id is `appState.activeAlbumId`. "Load album" loads its first song and makes it the
cue album. Song numbers are display-only, never part of titles. Motion goes through `motionMs`,
which returns 0 under reduced motion.

Colour says what a control changes (DESIGN.md, Colors): tempo (`--time`), bar (`--pattern`) or run
(`--run`); everything else is neutral. A region that changes one thing carries `tone-time`, `tone-pattern`
or `tone-run` (`tone` on `PracticeSection`), which points the shared primitives' `--signal` at that colour;
resting labels use `var(--tone-text, <original colour>)`. The palette (`palette` in the settings,
`data-palette` on `<html>`) is the original amber, where all three jobs are the one signal and nothing
looks different, or one of four dark-only Wada palettes, which only set tokens in `app.css` (the optional
hooks are listed there). Choosing a Wada palette sets the dark theme and disables Light / Match system.
A new control picks the tone of what it changes; it never adds a colour of its own.

### Practice tab (ramp / subdivision ladder / gap click / auto stop)

Practice settings are live like everything else: edits write `appState` directly and reach
the clock at the next bar (`onBar` re-runs `syncClock()`).
Each tool is a `PracticeSection`: a header (short title, one-line description or, while
closed, a summary; an on/off switch; `−`/`+` to fold). Sections fold in place, which is not a
drawer; which ones are closed is a per-device convenience in `mtr.device`.
`Stepper` numbers are typeable (`inputmode="decimal"`, commas allowed; snaps to `step`,
clamps on Enter/blur, Escape reverts).

### Persistence and sharing

- URL `?b=<bpm>&g=<grid>&c=<clicks>&k=<muted>` encodes the live deck. `g`
  is a digit string mapping states to `0..3`; `c` is one click count for all beats or
  `1.2.3` per beat (absent = 1); `k` lists per-beat 1/0 click masks (absent = none
  muted). A missing, empty or non-numeric `b` keeps the current tempo. Once released, these
  letters never change meaning: unknown params are ignored and a new meaning gets a new letter.
- Share links: `#s=<payload>` in the fragment carries one song or album
  (`share.ts`: `{ v: SCHEMA, t, d }` with compact tuples -> JSON -> deflate-raw when available ->
  base64url). A song's practice settings are a small block holding only values that differ from
  `LINK_DEFAULTS`, which are frozen: never change a value; a new field gets a new key, added there with
  what an old link meant by leaving it out (`toMax: false`, `then: 'stay'`). Decoding is
  size-capped, every field is re-validated (`validateSong`/`validateAlbum`), and a failure
  returns why (`corrupt`, `too-large`, `newer`, `unsupported`), shown in the banner.
  `App.onMount` reads the fragment before the sync effect rewrites the URL, then
  the inline `SharedInbox` panel (Library tab) offers: save (song -> album / new album / loose), load only, dismiss.
  Imported songs/albums always get fresh ids.
- Backup and export files (`backup.ts`): `{ format: 'mtr', kind: 'backup' | 'song' | 'album', v,
  app, at, data }`. `readImport()` takes any pasted text: a file of any kind, a share link, or an
  old `{ version: 3 }` backup; anything else is "not a backup". A full backup opens the Import panel
  (`ImportPanel.svelte`, inline in Settings → Backup, `ui.importing`): everything starts picked, an album
  folds open to pick songs, and an album whose name is already taken asks Merge / Replace / New name.
  Add (`mergeLibrary` in `library.ts`) brings in the picks with fresh ids and leaves the settings alone;
  merging skips songs already there (`sameSong`), and replacing an album first copies the library to the
  rescue store. Replace everything asks first, copies the current data to the rescue store, then restores
  everything (`applySettings`, preferences included). Song and album files open in the `SharedInbox`.
- Storage keys are name-neutral: `mtr.settings`, `mtr.library` (`{ songs, albums }`) and
  `mtr.device` (folded sections, hold hint, last query, last seen app version, tour state). Each is stored as
  `{ v, app, at, data }` (`format.ts`): `v` is the schema version (`SCHEMA`), `app` the
  `package.json` version (`__APP_VERSION__`, injected by `vite.config.ts`). Loading unwraps and
  runs `migrate()`, one step per schema bump; data from a newer schema is not read. Stored data
  must keep loading across releases: a shape change bumps `SCHEMA` and adds a migration step,
  while an optional field with a default needs neither.
- Never lose data on load (`persistence.ts`): text that can't be read, and a library that would
  lose songs or albums when validated, are copied to `mtr.rescue` before anything can save over
  them. A missing library gives the demo; an unreadable one gives an empty library. Data from a
  newer schema is not read and its key is never written this session. `getLoadIssues()` feeds
  one banner at start; Settings → Backup shows Copy rescued data / Discard while the rescue store
  has entries. Audio banners clear themselves (`audioBanner`); so does the save-failure banner
  (`noteSave`: shown when a settings or library write starts failing, cleared once both save again);
  other banners stay until dismissed.
- Open tabs: each tab keeps its own deck and settings, but a `storage` event for `mtr.library` makes the
  other tabs take over the saved library (`reloadLibrary`), so a stale tab never saves over newer edits.
- Presets live in the settings (`mtr.settings` → `presets`), so they ride the debounced save and
  JSON backups; they are not in the URL. An invalid preset is skipped on its own; only when
  none survive do they fall back to `DEFAULT_PRESETS`. A damaged beat becomes a plain beat
  instead of invalidating its bar. Library limits (200 songs per list, 100 albums) are
  enforced when adding, moving or importing, with a banner message.
- `resolveInitialSettings()` precedence: standalone PWA always uses saved
  settings; in a browser tab differing URL params override saved settings;
  otherwise saved settings; otherwise defaults.
- State syncs back to localStorage + URL through a debounced `$effect` (150ms);
  `history.replaceState` is intentionally debounced because it is expensive on
  mobile during BPM drags. The pending write runs at once on `pagehide` and when the page is hidden
  (`flushSync`), so closing the tab or swiping the app away right after an edit keeps it.

### PWA

`public/sw.js` and `public/manifest.webmanifest`; the service worker registers on
load as `/sw.js?v=<version>`, so each release is a new worker with caches `mtr-<version>-shell` /
`-assets` (activate deletes all others). The build emits `/version.json` (`{ version }`), which the
worker never caches: the app polls it and offers a Reload when a newer version is out, only while
stopped (never interrupt playback). Settings → About shows `APP_VERSION` and `APP_BUILD` (the commit
on Cloudflare or Vercel, else `local`).

The manifest's `"id": "/"` is the installed app's identity: keep it when the name or `start_url` changes.

### Releases

`CHANGELOG.md` is written by hand for users; commit messages stay developer-facing. Add user-visible
changes under `## Unreleased` as they land, adding the heading if the last release took it.

Release once the changes have been tested on `preview` and should go live: `patch` for fixes and small
polish, `minor` for a new feature. Changes users can't see (docs, deploy config) don't call for a release
of their own: they wait on `preview` for the next one. A
release commits and tags, so agents run it only when asked.

1. On `preview`, `npm run release patch|minor|major` (`scripts/release.mjs`): sets the version in
   `package.json` and the lockfile, moves `## Unreleased` under `## X.Y.Z (YYYY-MM-DD)`, builds, commits
   `chore(release): vX.Y.Z` and makes an annotated tag. It stops if there is nothing to release.
2. Push `preview`, `git switch master && git merge --ff-only preview`, then
   `git push --follow-tags origin master`; Cloudflare deploys from `master`.

The installed app offers Reload only when the version changes, so a user-visible change that reaches
production without a release goes unannounced.

## Invariants and sharp edges

- `src/domain/*` must stay pure (no DOM, no audio, no storage).
- `beatGrid.ts` operations return new arrays; never mutate in place — Svelte
  reactivity depends on reference changes.
- Grid length must stay within `MIN_BLOCKS..MAX_BLOCKS` (1-16); clicks per beat within `MIN_CLICKS..MAX_CLICKS` (1-13).
- URL/grid decoding must tolerate unknown codes and fall back to safe defaults.

## Known limitations

See `TODO.md` for open work. Constraints worth knowing before changing things:

- Swing and per-click volume need new per-click timing/gain paths in the clock; that
  needs a separate decision.
- Very short screens: the Deck shows the presets as thin rows; only an extreme
  16x16 bar on a <640px screen scrolls the Deck.
- No typed accent groups (`2+2+3`) or click-pattern macros: meters come from presets (editable in
  Settings) plus tapping beats.

## Conventions

- Match existing style; no new dependencies without clear need.
- No comments in code unless they explain non-obvious intent (the codebase
  favors sparse, meaningful comments).
- Prefer editing existing files over adding new ones.
