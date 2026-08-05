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

