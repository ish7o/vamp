<script lang="ts">
  import type { CountIn } from '../domain/state.ts'
  import { useCtrl } from './ctrl.ts'
  import { holdRepeat } from './holdRepeat.ts'
  const ctrl = useCtrl()

  const NEXT: Record<CountIn, CountIn> = { 0: 1, 1: 2, 2: 0 }
  const LABEL: Record<CountIn, string> = { 0: 'Off', 1: '1 bar', 2: '2 bars' }
</script>

  <div class="grid">
    <button type="button" class="step" aria-label="Minus 5" use:holdRepeat={() => ctrl.act.nudge(-5)}>−5</button>
    <button type="button" class="step" aria-label="Minus 1" use:holdRepeat={() => ctrl.act.nudge(-1)}>−1</button>
    <button type="button" class="step" aria-label="Plus 1" use:holdRepeat={() => ctrl.act.nudge(1)}>+1</button>
    <button type="button" class="step" aria-label="Plus 5" use:holdRepeat={() => ctrl.act.nudge(5)}>+5</button>
    <button type="button" class="step small" aria-label="Halve the tempo" onclick={ctrl.act.half}>÷2</button>
    <button type="button" class="step small" aria-label="Double the tempo" onclick={ctrl.act.double}>×2</button>
    <button type="button" class="step small tap" aria-label="Tap tempo" onclick={ctrl.act.tap}>
      <small>Tap</small>
      <b>{ctrl.ui.tapBpm ?? '·'}</b>
    </button>
    <button
      type="button"
      class="step small countin"
      class:on={ctrl.state.countIn > 0}
      aria-label="Count-in: {LABEL[ctrl.state.countIn]}. Tap to change."
      onclick={() => ctrl.act.setCountIn(NEXT[ctrl.state.countIn])}
    >
      <small>Count-in</small>
      <b>{LABEL[ctrl.state.countIn]}</b>
    </button>
  </div>

<style>
  .grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px; }
  .step {
    min-height: calc(var(--hit) * 1.05);
    border: 1px solid var(--line-hi); background: var(--surface);
    font-size: 1.15rem; font-weight: 900; font-variant-numeric: tabular-nums;
    user-select: none;
  }
  .step:active { background: var(--text); color: var(--bg); }
  .step.small { min-height: var(--hit); font-size: 1rem; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1px; }
  .step small { font-size: 0.55rem; letter-spacing: 0.08em; text-transform: uppercase; color: var(--dim); line-height: 1; }
  .step b { font-size: 0.85rem; font-weight: 900; line-height: 1; }
  .tap { border-color: var(--signal); }
  .tap small { color: var(--signal); }
  .tap:active small { color: var(--signal-ink); }
  .countin.on { background: var(--text); color: var(--bg); }
  .countin.on small { color: var(--bg); }
</style>
