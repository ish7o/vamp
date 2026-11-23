# Tutorial plan (Deck in TODO.md)

Status: planned and built 2026-11-22.

Changed while building:

- `mtr.device.tour` is `'pending' | 'done'` instead of `tourDone`. A true first visit (no
  `lastSeenVersion` and no saved settings) sets `'pending'`, and the tour auto-starts while it is pending.
  The original check could not restart the tour after a share-link visit or a tab closed mid-tour,
  because `noteVersionSeen()` had already recorded the version.
- Saving (settings and URL) pauses while the tour runs, so a tab closed mid-tour leaves the saved Deck untouched.
- Step 4 counts as done at once when the beat already has the most clicks; step 5 counts any click toggled.
- The hole is clipped to the screen area (`main`), and the target is scrolled into view when it isn't
  fully inside it: on a scrolling Deck a control half under the tab bar otherwise opened a way to the tabs.

## Context

New visitors land on a dense Deck whose main gestures are invisible: drag the BPM, tap a beat to
change its sound, hold a beat to select it, edit its clicks. The only teaching today is the "Hold a
beat to edit its clicks" line in `ClickEditor`. A first-visit tutorial teaches the Deck by doing it.

## Decided

- Learn by doing on the real Deck: one control is lit up with a one-line instruction, and the step
  moves on when the user actually does the gesture. No slides.
- The tutorial is a sandbox: when it ends, the Deck is put back as it was.
- It covers the Deck gestures, then one closing line about what the other tabs are for.

## What the user sees

- A dim scrim over the whole app with a cut-out around one real control, ringed in amber
  (`--signal`). Only that control can be touched; the rest of the screen is blocked.
- A coach card in the half of the screen away from the target: one short instruction in the
  hardware-label voice, a counter ("3 of 9") and Skip.
- When the gesture is done, the card moves to the next step. The card and the cut-out move with a
  short fade (`motionMs`, so 0 under reduced motion).

## Steps

Each step's "done" check compares app state with a snapshot taken when the step started.

| # | Target | Text | Done when |
|---|---|---|---|
| 1 | BPM readout | Drag the number up or down to set the tempo. Tap it to type one. | `bpm` changed |
| 2 | Beat cells | Tap a beat to change its sound: accent, normal, quiet, off. | a beat's `state` changed |
| 3 | Beat cells | Hold a beat to select it. | selection not empty |
| 4 | Click editor − / + | Add clicks to the selected beat with +. | the selected beat has more clicks |
| 5 | Click tiles | Tap a click to mute it. | a click of the selected beat is off |
| 6 | Beat cells | Tap the selected beat to unselect it. With nothing selected, click edits change every beat. | selection empty |
| 7 | Preset chips | Presets set a whole bar in one tap. | the grid was replaced by a preset (`meterName` set) |
| 8 | Play | Press Play. | `running` |
| 9 | Play | Press Stop. | not `running` |
| 10 | none (card only) | Practice: ramps, gap click, auto stop. Library: your songs and albums. Settings: presets, sound, backup. **Done** | Done pressed |

Edge cases:

- Step 7 is skipped when there are no presets.
- Step 2 clears the selection when it starts: in selection mode a tap toggles the selection instead
  of changing the sound.
- Step 1: typing a tempo counts as well.
- Step 8: the user presses Play themselves, so the iOS audio unlock in `ensureAudio()` still runs
  inside their gesture.

## Starting, skipping, replaying

- Auto-start only on a true first visit: `mtr.device` has no `lastSeenVersion` (read before
  `noteVersionSeen()` writes it) and no `tourDone`. People already using the app never get it pushed
  on them after an update.
- No auto-start when the visit opens a share link (`#s=`): the Library inbox wins, and the tour
  starts on the next visit.
- Skip or Done puts the Deck back (`bpm`, `grid`, `meterName` from the snapshot taken at start),
  clears the selection, stops playback and sets `tourDone`.
- Replay: "Show the tutorial" in Settings → About stops playback, switches to the Deck and starts at
  step 1.
- The hold hint in `ClickEditor` stays for people who skip. Step 3 goes through `toggleSelect`, which
  already sets `holdLearned`, so the hint disappears for anyone who did it.

## Code

- `src/lib/tour.ts`: the step list as data, `{ id, target, text, done(now, start) }`, plus `skipIf`
  for the presets step. `target` is a `data-tour` name; `now` and `start` are small snapshots
  (`bpm`, beat states and click counts, selection, `meterName`, `running`).
- `src/lib/Tour.svelte`: the overlay. `position: fixed` and outside the Deck's flow, so
  `DeckScreen`'s measuring and "the Deck never scrolls" are untouched. Four blocker rectangles around
  the hole leave only the target touchable. It measures the target every animation frame while open
  (the Deck re-lays itself out and the click editor grows), and calls `scrollIntoView` on the
  target when the Deck scrolls (16 x 16 bars on short phones).
- `data-tour` attributes on the readout (`TempoPanel.svelte`), `.cells` (`BarRow.svelte`), the − / +
  group and the click tiles (`ClickEditor.svelte`), the preset row (`PresetChips.svelte`) and Play
  (`TransportRow.svelte`).
- `src/lib/ctrl.ts`: `Ui.tour: number | null` (the current step); `act.startTour()`, `act.endTour()`.
- `src/App.svelte`: the start snapshot and the restore; the auto-start check in `onMount` (before
  `noteVersionSeen()`, after `openShareLink`); an `$effect` that advances when the current step's
  `done` is true; renders `<Tour />`.
- `src/storage/persistence.ts`: `DeviceState.tourDone` (`o.tourDone === true`), `loadTourDone()` /
  `saveTourDone()`. An optional field with a default, so no `SCHEMA` bump.
- `src/lib/SettingsScreen.svelte`: "Show the tutorial" in About.
- Docs: AGENTS.md (UI rules: the tour overlay is the only overlay besides `Dialog` and never edits
  anything itself; `tourDone` in the `mtr.device` list), DESIGN.md (scrim, cut-out ring, coach card),
  CHANGELOG `## Unreleased` ("A short hands-on tour of the Deck on your first visit, and again from
  Settings.").

## Verification

- `npm run check`.
- Headless Chromium driven over the DevTools protocol (as for the 2026-11-22 bug fixes), fresh profile:
  1. The tour starts on the first visit and not on the second.
  2. Each step advances only after its gesture: drag the readout, tap a beat, hold, +, tap a click,
     tap to unselect, a preset, Play, Stop.
  3. Blocked areas don't react.
  4. Skip at step 4 puts the BPM and bar back and sets `tourDone`.
  5. Settings → Show the tutorial runs it again and restores the Deck.
  6. A first visit through a `#s=` link opens the inbox, not the tour.
  7. No console errors.
