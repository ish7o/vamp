# TODO

## Open (asks from the user)

- [ ] Quick create: save the current deck as a new song in one step
- [ ] Tempo ramp: option to return back down after reaching the target
- [ ] Rethink the count-in display (e.g. light the beats up white)

### Presets (Settings)

- [ ] Ask for confirmation before deleting a time signature preset
- [ ] Animate preset reordering

### Settings cleanup

- [ ] In-ear side: check whether it actually works; remove it if it doesn't
- [ ] Rename "Left-handed layout" to "Mirror"

### Design system

- [ ] Unify shared controls across tabs (e.g. the Practice on/off switches differ from
  the Settings ones)
- [ ] Remove the useless labels at the bottom of the Practice and Settings tabs

### Localization

- [ ] Add language support (translatable UI strings, language choice in Settings)

## Follow-ups (not asked for yet)

- Swing: a Deck control that delays the 2nd (and 4th) click of 2- and 4-click beats, 50-75%
  (needs a per-click timing path in the clock).
- Per-click volume (needs a per-click gain path in the clock).
- The URL/localStorage sync is debounced 150ms, so an edit made right before closing
  the tab can be lost; flush on `pagehide`.
- Keyboard shortcuts cheat sheet, install button, "new version" banner (UI-SECTIONS.md).

## Done

- Deck: beats own their clicks (`{ state, clicks: boolean[] }`), up to 16 beats and
  13 clicks per beat; tap cycles a beat's sound, hold enters selection mode.
- Presets: named, editable in Settings; the meter label is derived (no pulse model).
- Practice tab: live settings (no Apply), collapsible sections with on/off switches,
  typeable numbers. Ramp runs from the Deck tempo to a target (every N bars or seconds)
  and stopping returns to the start tempo; auto stop; auto-advance.
- Library: loose songs + albums by id; share links for a song or an album; JSON
  export/import; song unloading with Undo; prev/next song shortcuts.
- Screen Wake Lock, instant volume.

## Env note

Use Node 18+ (nvm default is 24); the repo uses `package-lock.json`, so use npm.
