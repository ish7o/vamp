<script lang="ts">
  import { useCtrl } from './ctrl.ts'
  const ctrl = useCtrl()
</script>

<div class="pinned mirror">
  <div class="bpm" aria-label="Tempo {ctrl.state.bpm} BPM">
    <b>{ctrl.state.bpm}</b><small>BPM</small>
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
  .bpm { display: flex; align-items: baseline; justify-content: center; gap: 6px; padding: 0 16px; min-width: 38%; align-self: center; }
  .bpm b { font-size: 1.6rem; font-weight: 900; font-variant-numeric: tabular-nums; }
  .bpm small { font-size: 0.65rem; color: var(--time-text, var(--dim)); letter-spacing: 0.1em; }
  .play {
    flex: 1; min-height: calc(var(--hit) * 1.3);
    background: var(--run); color: var(--run-ink);
    font-weight: 900; font-size: 1.1rem; letter-spacing: 0.1em; text-transform: uppercase;
  }
  .play.running { background: var(--stop, var(--warn)); color: var(--stop-ink, #fff); }
</style>
