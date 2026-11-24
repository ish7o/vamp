<script lang="ts">
  import type { CountIn } from '../domain/state.ts'
  import { useCtrl } from './ctrl.ts'
  import { holdRepeat } from './holdRepeat.ts'

  let { side }: { side: 'down' | 'up' } = $props()
  const ctrl = useCtrl()

  const NEXT: Record<CountIn, CountIn> = { 0: 1, 1: 2, 2: 0 }
  const LABEL: Record<CountIn, string> = { 0: 'Off', 1: '1 bar', 2: '2 bars' }
</script>

<div class="side">
  {#if side === 'down'}
    <button type="button" class="step" aria-label="Minus 5" use:holdRepeat={() => ctrl.act.nudge(-5)}>−5</button>
    <button type="button" class="step" aria-label="Minus 1" use:holdRepeat={() => ctrl.act.nudge(-1)}>−1</button>
    <button type="button" class="step small" aria-label="Halve the tempo" onclick={ctrl.act.half}>÷2</button>
    <button type="button" class="step small tap" aria-label="Tap tempo" onclick={ctrl.act.tap}>
      <small>Tap</small>
      <b>{ctrl.ui.tapBpm ?? '·'}</b>
    </button>
  {:else}
    <button type="button" class="step" aria-label="Plus 5" use:holdRepeat={() => ctrl.act.nudge(5)}>+5</button>
    <button type="button" class="step" aria-label="Plus 1" use:holdRepeat={() => ctrl.act.nudge(1)}>+1</button>
    <button type="button" class="step small" aria-label="Double the tempo" onclick={ctrl.act.double}>×2</button>
    <button
      type="button"
      class="step small countin tone-run"
      class:on={ctrl.state.countIn > 0}
      aria-label="Count-in: {LABEL[ctrl.state.countIn]}. Tap to change."
      onclick={() => ctrl.act.setCountIn(NEXT[ctrl.state.countIn])}
    >
      <small>Count-in</small>
      <b>{LABEL[ctrl.state.countIn]}</b>
    </button>
  {/if}
</div>

<style>
  .side { display: grid; grid-template-rows: repeat(4, minmax(var(--hit), 1fr)); gap: 6px; width: calc(var(--hit) * 1.45); }
  .step {
    border: 1px solid var(--line-hi); background: var(--surface);
    font-size: 1.15rem; font-weight: 900; font-variant-numeric: tabular-nums;
    user-select: none; padding: 0; color: var(--tone-text, var(--text));
  }
  /* a run control inside the tempo panel: its label is the run colour, its value plain text */
  .step.countin { color: var(--text); }
  .step:active { background: var(--text); color: var(--bg); }
  .step.small { font-size: 1rem; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1px; }
  .step small { font-size: 0.55rem; letter-spacing: 0.08em; text-transform: uppercase; color: var(--tone-text, var(--dim)); line-height: 1; }
  .step b { font-size: 0.85rem; font-weight: 900; line-height: 1; }
  .tap { border-color: var(--signal); }
  .tap small { color: var(--signal); }
  .tap:active small { color: var(--signal-ink); }
  .countin.on { background: var(--run-on, var(--text)); color: var(--run-on-ink, var(--bg)); }
  .countin.on small { color: var(--run-on-ink, var(--bg)); }
</style>
