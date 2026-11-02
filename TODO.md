# TODO

## Open (asks from the user)

- [ ] Rethink the Practice tab UI: tempo ramp, gap click, stop automatically
- [ ] Quick create: save the current deck as a new song in one step

## Follow-ups (not asked for yet)

- Swing amount and per-click volume (need a clock change; deferred pending approval).
- The URL/localStorage sync is debounced 150ms, so an edit made right before closing
  the tab can be lost; flush on `pagehide`.
- Keyboard shortcuts cheat sheet, install button, "new version" banner (UI-SECTIONS.md).

## Done

- Deck: beats own their clicks (`{ state, clicks: boolean[] }`), up to 16 beats and
  13 clicks per beat; tap cycles a beat's sound, hold enters selection mode.
- Presets: named, editable in Settings; the meter label is derived (no pulse model).
- Tempo ramp: play resets to `startBpm`; per-bar or per-second steps (applied at bar
  boundaries); duration limit stops the clock; auto-advance.
- Library: loose songs + albums by id; share links for a song or an album; JSON
  export/import; song unloading with Undo; prev/next song shortcuts.
- Screen Wake Lock, instant volume.

## Env note

Use Node 18+ (nvm default is 24); the repo uses `package-lock.json`, so use npm.
