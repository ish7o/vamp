<script lang="ts">
  import { useCtrl } from './ctrl.ts'
  const ctrl = useCtrl()
</script>

<div class="transport" data-tour="play">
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
  .transport { display: grid; }
  .play {
    min-height: calc(var(--hit) * 1.4);
    background: var(--run); color: var(--run-ink);
    font-size: 1.4rem; font-weight: 900; letter-spacing: 0.12em; text-transform: uppercase;
    border: 2px solid var(--run-hi);
  }
  .play.running { background: var(--stop, var(--warn)); color: var(--stop-ink, #fff); border-color: var(--stop, var(--warn)); }
</style>
