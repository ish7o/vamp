# cliknoet — agent guide

A browser metronome for drummers. Swipe to scrub tempo, tap tempo, editable beat
grids, subdivisions, tempo ramps, mute patterns, and duration limits.
Client-only SPA (no backend, no network), installable as a PWA. Mobile-first,
dark, single-screen.

## Commands

Node 18+; the repo uses `package-lock.json`, so use npm.

- Install deps: `npm install`
- Dev server: `npm run dev`
- Production build: `npm run build` (runs `check` first, so a type error stops the Vercel deploy)
- Preview build: `npm run preview`
- Type/lint gate: `npm run check` (svelte-check + tsc). Run this after any change.

There is no test suite. `npm run check` is the verification gate.

## Stack

- Svelte 5 (runes: `$state`, `$derived`, `$effect`, `$props`) + TypeScript + Vite.
- Web Audio API for click synthesis; a Web Worker for look-ahead scheduling.
- `unmute-ios-audio` dependency exists for iOS audio unlocking.

## Layout

Domain logic is pure and lives in `src/domain/`. Infrastructure sits at the edges.

- `src/App.svelte` — composition root: owns the single `appState`, audio unlock,
  library ops, and wires the clock; exposes everything to screens as a `Ctrl`
  (`src/lib/ctrl.ts`: `state`, `ui`, `draft`, `view`, `act`) via Svelte context.
- `src/domain/` — pure logic, no I/O:
  - `state.ts` — `AppState` shape and `DEFAULT_STATE`.
  - `constants.ts` — `BeatState`, beat/click limits (`MAX_BLOCKS` = 16, `MAX_CLICKS` = 13).
  - `beatGrid.ts` — `Beat` (`{ state, clicks: boolean[] }`) and immutable grid ops
    (immutability contract: return new arrays/objects).
  - `timeSignatures.ts` — presets (`{ name, grid }`: a named exact bar, 0-8, user-edited;
    `DEFAULT_PRESETS` are the eight built-in meters) and their list ops/validation,
    `meterLabel` (preset name while the pattern still matches, else "n beats").
  - `practice.ts` — ramp + mute + duration + auto-advance bundle saved with songs.
  - `library.ts` — `Song`, `Album`, `Library` (loose songs + albums), validation,
    import helpers.
  - `bpm.ts` — clamp + Italian tempo marks.
  - `tempoRamp.ts`, `mutePattern.ts`, `duration.ts`, `sounds.ts`.
  - `changelog.ts` — `parseChangelog` (`##` headings and `- ` bullets only) for Settings → What's new.
- `src/audio/clock.ts` — `MetronomeClock`: Web Audio scheduling + callbacks.
- `src/audio/scheduler-worker.ts` — worker ticker that drives look-ahead.
- `src/storage/format.ts` — pure: `SCHEMA`, the `{ v, app, at, data }` wrapper, migrations.
- `src/storage/persistence.ts` — localStorage load/validate/save + precedence.
- `src/storage/url.ts` — encode/decode the live-config URL `?b=&g=&c=&k=`.
- `src/storage/share.ts` — `#s=` song/album share links.
- `src/storage/backup.ts` — backup/export files and reading pasted import text.
- `src/lib/` — screens, one per bottom tab (`DeckScreen`, `PracticeScreen`, `LibraryScreen`,
  `SettingsScreen`) and parts (`TempoPanel`, `TempoSide`, `BarRow`, `ClickEditor`, `PresetChips`,
  `PresetEditor`, `SongCueRow`, `ModifiedBar`, `TransportRow`, `PracticeSection`, `Stepper`,
  `AlbumList`, `AlbumView`, `SharedInbox`, `Dialog`, `Banner`, `Notice`, `TabBar`, `PinnedTransport`),
  plus helpers (`holdRepeat.ts`, `motion.ts`, `draftBar.svelte.ts`).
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

Tempo ramp: there is no start tempo. A run starts from the Deck BPM at Play and moves
towards `targetBpm` (up or down) and stays there. `unit: 'bars'` steps `step` BPM after
every `every` bars; `unit: 'sec'` moves `step` BPM per `every` seconds, applied at bar
boundaries as `step * barSeconds / every`. Stopping puts the Deck back on the tempo the run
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
deck; later deck edits do not write back to the song. The song row's ✕ (`unloadSong`) sets
`activeSongId` to null but keeps tempo, bar, playback and the cue album; it turns auto-advance off.

Feedback: there is no toast and no Undo. Deleting saved things (songs, albums, presets, restoring the
default presets) asks first in a confirm `Dialog`; other actions just happen. A result the user needs
(copy, share via clipboard, import) is a short `ui.notice` line under its button, keyed by `notify(key, text)`.

### UI rules (redesign brief)

No dropdowns, popovers, drawers or sheets for editing; `<dialog>` only in `Dialog.svelte`
(naming, delete confirmation, text/import). No swipe navigation (it conflicts with the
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
device in `mtr.device`. "What's new" folds the same way and renders `CHANGELOG.md` (imported `?raw`);
`## Unreleased` shows only in development, and the section is hidden while nothing else is there.
The Deck is three zones: pattern on top (bar row with a +/- column at the end that adds or removes the last beat; at most two rows of up to 8 beats; click dots grouped in balanced rows; click editor whose tiles are grouped the same way with the -/+ buttons at the far right),
the BPM readout exactly in the middle, a column of tempo buttons on each side of it (-5 -1 half Tap | +5 +1 double Count-in), presets, song cue and Play below. Touch
size (`--hit`) is set by `DeckScreen` from the screen size and steps down until the readout is
centred (within 15px) and nothing scrolls; short screens and 16 x 16 bars cannot always be centred.

Library is a two-level browser: the album list (search, Load, `•••` for Share/Delete) and the
album view (back arrow, select-all editable name, Load, songs). `ui.libraryAlbum` says which
shows; the browsed album id is `appState.activeAlbumId`. "Load album" loads its first song and
makes it the cue album. Song numbers are display-only, never part of titles. `•••` panels
slide open (`motionMs` returns 0 under reduced motion).

### Practice tab (ramp / gap click / auto stop)

Practice settings are live like everything else: edits write `appState` directly and reach
the clock at the next bar (`onBar` re-runs `syncClock()`). There is no Apply step.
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
  `LINK_DEFAULTS`, which are frozen: never change them; a new field gets a new key. Decoding is
  size-capped, every field is re-validated (`validateSong`/`validateAlbum`), and a failure
  returns why (`corrupt`, `too-large`, `newer`, `unsupported`), shown in the banner.
  `App.onMount` reads the fragment before the sync effect rewrites the URL, then
  the inline `SharedInbox` panel (Library tab) offers: save (song -> album / new album / loose), load only, dismiss.
  Imported songs/albums always get fresh ids.
- Backup and export files (`backup.ts`): `{ format: 'mtr', kind: 'backup' | 'song' | 'album', v,
  app, at, data }`. `readImport()` takes any pasted text: a file of any kind, a share link, or an
  old `{ version: 3 }` backup; anything else is "not a backup". A full backup asks first, copies the
  current data to the rescue store, then restores everything (`applySettings`, preferences
  included). Song and album files open in the `SharedInbox`.
- Storage keys are name-neutral: `mtr.settings`, `mtr.library` (`{ songs, albums }`) and
  `mtr.device` (folded sections, hold hint, last query, last seen app version). Each is stored as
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
  has entries. Audio banners clear themselves (`audioBanner`); other banners stay until dismissed.
  `Banner` takes props (`text`, `tone: 'warn' | 'info'`, optional `action`, `onDismiss`): warnings come
  from `ui.banner`, version news from `ui.update`, so neither overwrites the other.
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
  mobile during BPM drags.

### PWA

`public/sw.js` and `public/manifest.webmanifest`; the service worker registers on
load as `/sw.js?v=<version>`, so each release is a new worker with caches `mtr-<version>-shell` /
`-assets` (activate deletes all others). The build emits `/version.json` (`{ version }`), which the
worker never caches. Settings → About shows `APP_VERSION` and `APP_BUILD` (`format.ts`: the first 7
characters of `VERCEL_GIT_COMMIT_SHA`, else `local`).
In production `App.svelte` fetches `/version.json` (`no-store`) on start, when the tab becomes visible
and every 30 minutes; a newer version (`isNewerVersion`, numeric `x.y.z`) sets `ui.update`: an `info`
banner with Reload, shown only while stopped; dismissing it hides it until the next start. On start,
`noteVersionSeen()` compares `APP_VERSION` with `mtr.device` `lastSeenVersion`: after an update it shows
"Updated to X" once and opens What's new; a first visit only records the version. The manifest's `"id": "/"` is the installed app's identity: keep it when the name or
`start_url` changes.

### Releases

`CHANGELOG.md` is written by hand for users; commit messages stay developer-facing. Add user-visible
changes under `## Unreleased` as they land. To release, by hand:

1. Move the `## Unreleased` items under `## X.Y.Z (YYYY-MM-DD)` in `CHANGELOG.md`.
2. Set `"version"` in `package.json`.
3. Commit `chore(release): vX.Y.Z`, then `git tag vX.Y.Z`.
4. Push with tags; Vercel deploys from master.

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
- No typed accent groups (`2+2+3`) or click-pattern macros since the Bar tab was removed;
  meters come from presets (editable in Settings) plus tapping beats.

## Conventions

- Match existing style; no new dependencies without clear need.
- No comments in code unless they explain non-obvious intent (the codebase
  favors sparse, meaningful comments).
- Prefer editing existing files over adding new ones.
