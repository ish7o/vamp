# TODO

## Tempo ramp — "per sec" mode not implemented

- The `perBar` option in the ramp settings is never read by the scheduler.
  Both "per bar" and "per sec" currently increment BPM per bar.
  See ramp block in `src/audio/clock.ts` (`scheduleNextBeat`) and
  `nextRampBpm` in `src/domain/tempoRamp.ts`.
- `startBpm` is unused/vestigial: the ramp always starts from the current
  BPM instead of resetting to `startBpm`.
- Decide expected semantics for "per sec" (e.g. n BPM per second, computed
  from the actual beat interval) before implementing.

## Volume changes are not applied instantly
- The volume slider only takes effect on the next bar: `syncClock()` runs from
  the `onBar` callback, so mid-bar `state.volume` edits aren't pushed to the
  clock. Make `setVolume` take effect immediately (e.g. push on the next beat,
  or throttle-debounce slider input and call `clock.setVolume` directly).

## Screen Wake Lock
- Integrate the Screen Wake Lock API (`navigator.wakeLock`) to keep mobile
  screens awake while the metronome is actively running.
- Automatically re-request lock when returning from background visibility.
- Release lock when metronome stops or pauses.

## Library: Songs, Albums, Setlists & Import/Export
- Data models for presets:
  - `Song`: name, BPM, grid/subdivisions, sound, mute/ramp settings, duration.
  - `Setlist` / `Album`: ordered list of songs for live sets or album rehearsals.
  - `Library`: collection of songs and setlists stored locally (`localStorage` / IndexedDB).
- Rehearsal UX: Quick-load interface with fast next/previous song switching
  (via keyboard shortcuts, foot pedals, or big swipe targets).
- Settings / Data management:
  - JSON export/import for library backups and sharing.
  - URL encoding/decoding for single songs or full setlists.

## Time Signature System & Beat Grid Semantics
- Clarify and formalize time signatures:
  - Adding/removing blocks currently changes the numerator (beats per bar),
    but the denominator is fixed to quarter notes (`beatTime = 60 / bpm`).
  - Add explicit time signature denominator and display (e.g. 4/4, 3/4, 6/8, 7/8).
  - Support compound and asymmetric meters where the base pulse can be eighth notes
    or dotted quarters (e.g. 7/8 grouped as 2+2+3).

## Per-Beat Subdivision & Micro-Grid Editor
- Replace or enhance the global subdivision selector with a per-beat click/micro-grid editor:
  - Allow each beat block in the bar to define its own subdivision / click count
    (e.g. Beat 1: 2 clicks for 8ths; Beat 2: 3 clicks for triplets; Beat 3: 4 clicks for 16ths).
  - Support arbitrary micro-clicks per beat for tuplets, dotted rhythms, and metric shifts.
  - Provide a quick "apply to all beats" shortcut to maintain fast setup for standard grooves.


