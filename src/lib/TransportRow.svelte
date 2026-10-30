<script lang="ts">
  import type { CountIn } from '../domain/state.ts'
  import { useCtrl } from './ctrl.ts'
  const ctrl = useCtrl()

  const NEXT: Record<CountIn, CountIn> = { 0: 1, 1: 2, 2: 0 }
  const LABEL: Record<CountIn, string> = { 0: 'Off', 1: '1 bar', 2: '2 bars' }
</script>

<div class="transport mirror">
  <button
    type="button"
    class="countin"
    class:on={ctrl.state.countIn > 0}
    aria-label="Count-in: {LABEL[ctrl.state.countIn]}. Tap to change."
    onclick={() => ctrl.act.setCountIn(NEXT[ctrl.state.countIn])}
  >
    <small>Count-in</small>
    <b>{LABEL[ctrl.state.countIn]}</b>
  </button>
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
  .transport { display: grid; grid-template-columns: minmax(0, 0.8fr) minmax(0, 2fr); gap: 6px; }
  :global(:root[data-hand="left"]) .transport { direction: rtl; }
  :global(:root[data-hand="left"]) .transport > * { direction: ltr; }
  .countin {
    min-height: calc(var(--hit) * 1.4);
    border: 1px solid var(--line-hi); background: var(--surface);
    display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px;
  }
  .countin small { font-size: 0.55rem; letter-spacing: 0.1em; text-transform: uppercase; color: var(--dim); }
  .countin b { font-size: 0.85rem; font-weight: 900; }
  .countin.on { background: var(--text); color: var(--bg); }
  .countin.on small { color: var(--bg); }
  .play {
    min-height: calc(var(--hit) * 1.4);
    background: var(--signal); color: var(--signal-ink);
    font-size: 1.4rem; font-weight: 900; letter-spacing: 0.12em; text-transform: uppercase;
    border: 2px solid var(--signal-hi);
  }
  .play.running { background: var(--warn); color: #fff; border-color: var(--warn); }
</style>
