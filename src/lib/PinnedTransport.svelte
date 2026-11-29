<script lang="ts">
  import { useCtrl } from './ctrl.ts'
  const ctrl = useCtrl()
</script>

<div class="pinned mirror">
  <div class="bpm" aria-label="Tempo {ctrl.state.bpm} BPM">
    <b>{ctrl.state.bpm}</b><small>BPM</small>
    {#if ctrl.view.status.rampProgress !== null}
      <span class="track" aria-hidden="true"><i style:width="{(ctrl.view.status.rampProgress * 100).toFixed(2)}%"></i></span>
    {/if}
  </div>
  <button
    type="button"
    class="play"
    class:running={ctrl.state.running}
    data-play
    aria-label={ctrl.state.running ? 'Stop' : 'Start'}
    onclick={ctrl.act.togglePlay}
  >{ctrl.state.running ? '■ Stop' : '▶ Play'}</button>
</div>

<style>
  .pinned {
    display: flex; align-items: stretch; flex: none;
    border-top: 2px solid var(--text); background: var(--surface);
  }
  .bpm { position: relative; display: flex; align-items: baseline; justify-content: center; gap: 6px; padding: 0 16px; min-width: 38%; align-self: center; }
  /* a running ramp: the line under the tempo fills towards the target, as on the Deck */
  .bpm:has(.track) { align-self: stretch; align-items: center; }
  .track { position: absolute; left: 0; right: 0; bottom: 0; height: 4px; background: var(--line); }
  .track i { display: block; height: 100%; background: var(--time); transition: width 200ms ease; }
  @media (prefers-reduced-motion: reduce) { .track i { transition: none; } }
  .bpm b { font-size: 1.6rem; font-weight: 900; font-variant-numeric: tabular-nums; }
  .bpm small { font-size: 0.65rem; color: var(--time-text, var(--dim)); letter-spacing: 0.1em; }
  .play {
    flex: 1; min-height: calc(var(--hit) * 1.3);
    background: var(--run); color: var(--run-ink);
    font-weight: 900; font-size: 1.1rem; letter-spacing: 0.1em; text-transform: uppercase;
  }
  .play.running { background: var(--stop, var(--warn)); color: var(--stop-ink, #fff); }
</style>
