# cliknoet — agent guide

A browser metronome for drummers. Swipe to scrub tempo, tap tempo, editable beat
grids, subdivisions, tempo ramps, mute patterns, and duration limits.
Client-only SPA (no backend, no network), installable as a PWA. Mobile-first,
dark, single-screen.

## Commands

- Install deps: `npm install`
- Dev server: `npm run dev`
- Production build: `npm run build`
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
  gesture handling, and wires callbacks to the clock and child components.
- `src/domain/` — pure logic, no I/O:
  - `state.ts` — `AppState` shape and `DEFAULT_STATE`.
  - `constants.ts` — `BeatState`, `NOTE_DIVISIONS` (legacy `?d=` links only), beat/click limits.
  - `beatGrid.ts` — `Beat` (`{ state, clicks: boolean[] }`) and immutable grid ops
    (immutability contract: return new arrays/objects).
  - `timeSignatures.ts` — `Pulse`, derived time-signature label, accent groups
    (`2+2+3`), meter presets.
  - `library.ts` — `Song`, `Album`, `Library` (loose songs + albums), validation,
    legacy migration, import helpers.
  - `bpm.ts` — clamp + Italian tempo marks.
  - `tempoRamp.ts`, `mutePattern.ts`, `duration.ts`, `sounds.ts`.
- `src/audio/clock.ts` — `MetronomeClock`: Web Audio scheduling + callbacks.
- `src/audio/scheduler-worker.ts` — worker ticker that drives look-ahead.
- `src/storage/persistence.ts` — localStorage load/validate/save + precedence.
- `src/storage/url.ts` — encode/decode the live-config URL `?b=&g=&c=&k=&p=`.
- `src/storage/share.ts` — `?shared=true&data=` song/album share links.
- `src/lib/` — presentational Svelte components (`BeatGrid`, `MeterEditor`, `ClickEditor`, `ShareDialog`).
- `src/app.css` — theme tokens (CSS vars) and responsive size tokens.

Non-core: `mocks/`, `animations.html`, `bpm-change-animations.html`, `test.html`
are design prototypes, not part of the app. `Counter.svelte` is unused template
scaffolding.

## Core mechanics (stable contracts)

### Timing pipeline

`MetronomeClock` schedules clicks ahead of `ctx.currentTime` using a look-ahead
window. A Web Worker posts `tick` every ~25ms, and each tick schedules any beats
falling inside the window. The worker is required because main-thread timers and
`requestAnimationFrame` are throttled/paused in background tabs, which would
starve the look-ahead queue and cause drift or silence. Do not replace the worker
with main-thread timing.

Per beat: `beatTime = 60 / bpm`; each beat is divided into its own
`beat.clicks.length` clicks (1-16), and `clicks[i] === false` mutes click `i`. Only the
first click of a beat uses the beat's `BeatState` sound; the rest are `normal`.
`silent` beats play nothing. Mute, ramp, and duration are evaluated at bar
boundaries.

The BPM counts one *pulse* (`AppState.pulse`: note 1/2, 1/4, 1/8 or 1/16, optionally
dotted). The pulse only names the unit for display (`formatTimeSig`: 2 dotted quarters =
6/8, 7 eighths = 7/8); it never changes playback. Accent groups (`2+2+3`) are just
which beats are `accent`.

Tempo ramp: pressing play with a ramp active resets BPM to `startBpm`. `perBar`
steps `step` BPM per bar; otherwise `step` BPM per second, applied at bar boundaries
as `step * barSeconds`. The clock keeps the fractional tempo and reports the rounded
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
deck; later deck edits do not write back to the song.

### Apply workflow (ramp / mute / duration)

These three are edited as pending drafts and only reach the live config when the
user taps **Apply** in the Lab tab, which stops the clock. BPM, grid
(sounds, clicks, meter), sound, and volume are live. Preserve this distinction.

### Persistence and sharing

- URL `?b=<bpm>&g=<grid>&c=<clicks>&k=<muted>&p=<pulse>` encodes the live deck. `g`
  is a digit string mapping states to `0..3`; `c` is one click count for all beats or
  `1.2.3` per beat (absent = 1); `k` lists per-beat 1/0 click masks (absent = none
  muted); `p` is the pulse (`8`, `4d`). The old `?d=<division label>` still decodes
  (as a uniform click count) when `c` is absent.
- Share links: `?shared=true&data=<payload>` carries one song or album
  (`share.ts`: compact tuples -> JSON -> deflate-raw when available -> base64url).
  Decoding is size-capped and every field is re-validated (`validateSong`/`validateAlbum`).
  `App.onMount` reads the params before the sync effect rewrites the URL, then
  `ShareDialog` offers: save (song -> album / new album / loose), load only, dismiss.
  Imported songs/albums always get fresh ids.
- Library storage: `cliknoet_library` (`{ songs, albums }`). The pre-library
  `cliknoet_setlists` key is migrated on first load. Legacy settings
  (`grid` as `BeatState[]`, `clicksPerBeat`, `subClickMask`, `noteDivision`) are
  migrated in `validateSettings`.
- `resolveInitialSettings()` precedence: standalone PWA always uses saved
  settings; in a browser tab differing URL params override saved settings;
  otherwise saved settings; otherwise defaults.
- State syncs back to localStorage + URL through a debounced `$effect` (150ms);
  `history.replaceState` is intentionally debounced because it is expensive on
  mobile during BPM drags.

### PWA

`public/sw.js` and `public/manifest.webmanifest`; the service worker registers on
load.

## Invariants and sharp edges

- `src/domain/*` must stay pure (no DOM, no audio, no storage).
- `beatGrid.ts` operations return new arrays; never mutate in place — Svelte
  reactivity depends on reference changes.
- Grid length must stay within `MIN_BLOCKS..MAX_BLOCKS` (1-32); clicks per beat within `MIN_CLICKS..MAX_CLICKS` (1-16).
- A tempo ramp with equal start/end BPM cannot move; the Lab blocks applying it (`isRampBlocked`).
- URL/grid decoding must tolerate unknown codes and fall back to safe defaults.

## Known limitations

See `TODO.md` for the authoritative, current list. Highlights:

- Songs store tempo, pulse and the bar only; ramp/mute/duration are not part of a song.
- A loaded song is a copy: there is no "update song from deck" action yet.
- The pulse does not rescale BPM when changed (it is a label for the unit the BPM counts).

## Conventions

- Match existing style; no new dependencies without clear need.
- No comments in code unless they explain non-obvious intent (the codebase
  favors sparse, meaningful comments).
- Prefer editing existing files over adding new ones.
