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
