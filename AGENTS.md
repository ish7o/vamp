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
  - `constants.ts` — `BeatState`, `NOTE_DIVISIONS`, block limits.
  - `beatGrid.ts` — immutable grid ops (immutability contract: return new arrays).
  - `bpm.ts` — clamp + Italian tempo marks.
  - `tempoRamp.ts`, `mutePattern.ts`, `duration.ts`, `sounds.ts`.
- `src/audio/clock.ts` — `MetronomeClock`: Web Audio scheduling + callbacks.
- `src/audio/scheduler-worker.ts` — worker ticker that drives look-ahead.
- `src/storage/persistence.ts` — localStorage load/validate/save + precedence.
- `src/storage/url.ts` — encode/decode shareable `?b=&d=&g=` config.
- `src/lib/` — presentational Svelte components.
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

Per beat: `beatTime = 60 / bpm`; the block is subdivided `perBeat` times. Only the
first subdivision of a block uses the block's `BeatState` sound; the rest are
`normal`. `silent` blocks play nothing. Mute, ramp, and duration are evaluated at
bar boundaries.

### Audio unlock (iOS-critical)

Audio only works from a user gesture. `ensureAudio()` must set the iOS
`audioSession` type to `playback`, create the `AudioContext`, play a silent buffer
synchronously, then `resume()`. Calling `resume()` alone is not sufficient on iOS
WebKit. Keep this inside the gesture handler.

### State flow

`App.svelte` owns one reactive `appState`. UI edits mutate it; `syncClock()`
pushes config into the clock. Clock callbacks (`onBeat`, `onBar`, `onBpmChange`,
`onStop`) write back into state. `onBar` re-runs `syncClock()`, so live config
changes currently apply at bar boundaries (this is why volume changes are
delayed — see Known limitations).

### Apply workflow (ramp / mute / duration)

These three are edited as pending drafts and only reach the live config when the
user taps **Apply** in the settings drawer, which stops the clock. BPM,
subdivision, grid, sound, and volume are live. Preserve this distinction.

### Persistence and sharing

- URL `?b=<bpm>&d=<division>&g=<grid>` encodes a shareable config; `g` is a digit
  string mapping states to `0..3`.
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
- Grid length must stay within `MIN_BLOCKS..MAX_BLOCKS`.
- A tempo ramp with equal start/end BPM cannot move; the UI blocks enabling it.
- URL/grid decoding must tolerate unknown codes and fall back to safe defaults.

## Known limitations

See `TODO.md` for the authoritative, current list. Highlights:

- Tempo ramp "per sec" is not implemented — both modes currently step per bar;
  `startBpm` is vestigial.
- Volume changes apply on the next bar, not instantly.

## Conventions

- Match existing style; no new dependencies without clear need.
- No comments in code unless they explain non-obvious intent (the codebase
  favors sparse, meaningful comments).
- Prefer editing existing files over adding new ones.
