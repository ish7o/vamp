<script lang="ts">
  import { MAX_BLOCKS, MIN_BLOCKS } from '../domain/constants.ts'
  import { useCtrl } from './ctrl.ts'
  const ctrl = useCtrl()

  const WORD: Record<string, string> = { accent: 'Acc', normal: 'Norm', ghost: 'Quiet', silent: 'Off' }
  const FULL: Record<string, string> = { accent: 'Accent', normal: 'Normal', ghost: 'Quiet', silent: 'Off' }

  const live = $derived(ctrl.state.running)
  const full = $derived(ctrl.state.grid.length >= MAX_BLOCKS)
  const single = $derived(ctrl.state.grid.length <= MIN_BLOCKS)
</script>

<div class="bar" role="group" aria-label="The bar: {ctrl.view.label}">
  <div class="side">
    <button type="button" aria-label="Add a beat at the start" disabled={full} onclick={ctrl.act.prependBeat}>+</button>
    <button type="button" aria-label="Remove the first beat" disabled={single} onclick={ctrl.act.removeFirstBeat}>−</button>
  </div>
  <div class="cells">
    {#each ctrl.state.grid as beat, i (i)}
      {@const isNow = live && ctrl.ui.currentBeat === i}
      <button
        type="button"
        class="cell s-{beat.state}"
        class:sel={ctrl.view.scope === i}
        class:now={isNow}
        aria-pressed={ctrl.view.scope === i}
        aria-label="Beat {i + 1}, {FULL[beat.state]}, {beat.clicks.length} click{beat.clicks.length === 1 ? '' : 's'}"
        onclick={() => ctrl.act.selectBeat(i)}
      >
        <span class="n">{i + 1}</span>
        <span class="dots" class:dense={beat.clicks.length > 8}>
          {#each beat.clicks as on, j (j)}
            <i class:off={!on} class:tick={isNow && ctrl.ui.currentSub === j && on}></i>
          {/each}
        </span>
        <span class="w">{WORD[beat.state]}</span>
      </button>
    {/each}
  </div>
  <div class="side">
    <button type="button" aria-label="Add a beat at the end" disabled={full} onclick={ctrl.act.addBeat}>+</button>
    <button type="button" aria-label="Remove the last beat" disabled={single} onclick={ctrl.act.removeLastBeat}>−</button>
  </div>
</div>

<style>
  .bar { display: grid; grid-template-columns: var(--hit) minmax(0, 1fr) var(--hit); gap: 4px; min-height: calc(var(--hit) * 2 + 4px); }
  .side { display: grid; grid-template-rows: 1fr 1fr; gap: 4px; }
  .side button { min-height: var(--hit); border: 1px solid var(--line-hi); background: var(--surface); font-size: 1.4rem; font-weight: 900; }
  .side button:active:not(:disabled) { background: var(--text); color: var(--bg); }
  .cells { display: grid; grid-template-columns: repeat(auto-fit, minmax(var(--hit), 1fr)); gap: 4px; grid-auto-rows: minmax(calc(var(--hit) * 1.1), 1fr); }
  .cell {
    display: flex; flex-direction: column; align-items: center; justify-content: space-between;
    padding: 5px 1px;
    border: 2px solid var(--line-hi); background: var(--surface2); color: var(--text);
    font-weight: 900;
  }
  .n { font-size: 0.9rem; line-height: 1; }
  .w { font-size: 0.55rem; letter-spacing: 0.04em; text-transform: uppercase; line-height: 1; }
  .dots { display: flex; flex-wrap: wrap; gap: 3px; justify-content: center; align-content: center; max-width: 100%; min-height: 8px; }
  .dots i { width: 8px; height: 8px; background: currentColor; opacity: 0.95; }
  .dots i.off { background: transparent; border: 1px solid currentColor; opacity: 0.55; }
  .dots i.tick { background: var(--signal-hi); border-color: var(--signal-hi); opacity: 1; transform: scale(1.4); }
  .dots.dense i { width: 4px; height: 4px; }

  .cell.s-accent { background: var(--signal); border-color: var(--signal-hi); color: var(--signal-ink); }
  .cell.s-ghost { background: var(--bg); border-style: dashed; color: var(--dim); }
  .cell.s-silent { background: repeating-linear-gradient(135deg, var(--bg) 0 5px, var(--surface) 5px 10px); border-color: var(--line); color: var(--muted); }
  .cell.sel { box-shadow: 0 0 0 2px var(--bg), 0 0 0 4px var(--text); z-index: 1; }
  .cell.now { outline: 3px solid var(--text); outline-offset: 0; transform: scale(1.04); z-index: 2; }
</style>
