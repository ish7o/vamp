# TODO

## Session checklist (asks from the user)

- [x] Continue the uncommitted WIP (setlists, time signatures, wake lock, micro-grid, import/export)
- [x] Keep Node/pnpm/npm versions in mind (see note below)
- [x] Fix default `activeSongTitle` mismatch (`WAR PIGS` vs `01. WAR PIGS`) in `state.ts`
- [x] Validate setlists loaded from localStorage / imported JSON
- [x] Fix svelte-check a11y warning on the bottom `<nav role="tablist">`
- [x] Keyboard shortcuts for previous/next song
- [x] Final `npm run check` clean

Already done in the WIP (verified in code): Screen Wake Lock, instant volume
(`onVolumeChange` calls `clock.setVolume`), setlists UI + prev/next cue, JSON
export/import, per-beat click mask, time-signature presets.

## Round 2 checklist (asks from the user)

Decisions made (user: "decide yourself" for 1; "doubt me" for 2 and 3):

1. Tempo ramp
   - [x] `startBpm` is honoured: pressing play with a ramp active resets BPM to `startBpm`
   - [x] "per sec" mode = `step` BPM per second of playing time, applied at bar
         boundaries as `step * barSeconds` (fractional BPM kept inside the clock)
   - [x] Lab UI: step-mode select (per bar / per sec), decimal steps
   - [x] Fix Lab duration units (`minutes` was never a valid unit; use bars/sec/min)
   - [x] Clock stops scheduling once the duration limit stops it
2. Any time signature, any clicks per beat, still easy
   - [x] Beat model: each beat owns its click pattern (`{ state, clicks: boolean[] }`)
   - [x] Pulse model: tempo note (2/4/8/16, optionally dotted) -> derived label (6/8 = 2 dotted quarters)
   - [x] Up to 32 beats, up to 16 clicks per beat
   - [x] Meter editor: presets + pulse chips + grouping text (beat count via grid +/- or groups) (`2+2+3`)
   - [x] Click editor: scope ALL beats / one beat, count stepper, per-click toggles, macros
   - [x] Persistence + URL migrate from the old `grid/clicksPerBeat/subClickMask/noteDivision`
3. Library: songs + albums, shareable
   - [x] Library = loose songs + albums of songs (replaces "setlists"); ids instead of titles
   - [x] Migrate legacy `cliknoet_setlists` storage
   - [x] `?shared=true&data=...` link carries a song or an album (compressed, validated)
   - [x] Share dialog: save album / save song (to an album, new album, or loose) / load only / dismiss
   - [x] Share buttons for a song and an album; delete song / album
   - [x] Strip share params from the URL after handling
4. Wrap-up
   - [x] `npm run check` + `npm run build` clean
   - [x] Browser smoke test of the deck, meter/click editors, and a share link round trip
   - [x] Update AGENTS.md (state flow, persistence/sharing, known limitations)

Env note: the shell's default Node is v16.20.2 (nvm), which is too old for
Vite 8 and pnpm. Use Node 18+ (e.g. `nvm use 24` or `/usr/bin/node`); the repo
uses `package-lock.json`, so use npm.

## Open follow-ups (not asked for yet)

- "Update song from deck" action, and rename/reorder/move songs between albums.
- Songs only store tempo, pulse and the bar; optionally add sound, ramp, mute, duration.
- Changing the pulse relabels only; offer "keep the same speed" (e.g. 1/4 -> 1/8 doubles BPM).
- The URL/localStorage sync is debounced 150ms, so an edit made right before closing
  the tab can be lost; flush on `pagehide`.
- Unused legacy components in `src/lib/` (`SettingsDrawer`, `SubdivisionSelector`,
  `SubdivisionGlyph`, `TempoSteps`, `PlayControls`, `Counter`) and `NOTE_DIVISIONS`
  outside legacy `?d=` decoding could be deleted.
- `jsonExportText` in `App.svelte` is re-derived (with a timestamp) on every state change.
