<script lang="ts">
  import { MAX_BLOCKS } from '../domain/constants.ts'
  import { useCtrl } from './ctrl.ts'
  const ctrl = useCtrl()

  const WORD: Record<string, string> = { accent: 'Acc', normal: 'Norm', ghost: 'Quiet', silent: 'Off' }
  const FULL: Record<string, string> = { accent: 'Accent', normal: 'Normal', ghost: 'Quiet', silent: 'Off' }

  const live = $derived(ctrl.state.running)
</script>

<div class="bar" role="group" aria-label="The bar: {ctrl.view.label}">
  <button
    type="button"
    class="edge"
    aria-label="Add a beat at the start"
    disabled={ctrl.state.grid.length >= MAX_BLOCKS}
    onclick={ctrl.act.prependBeat}
  >+</button>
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
  <button
    type="button"
    class="edge"
    aria-label="Add a beat at the end"
    disabled={ctrl.state.grid.length >= MAX_BLOCKS}
    onclick={ctrl.act.addBeat}
  >+</button>
</div>

<style>
  .bar { display: grid; grid-template-columns: repeat(auto-fill, minmax(calc(var(--hit) * 1), 1fr)); gap: 4px; }
  .cell {
    min-height: calc(var(--hit) * 1.1);
    display: flex; flex-direction: column; align-items: center; justify-content: space-between;
    padding: 3px 1px;
    border: 2px solid var(--line-hi); background: var(--surface2); color: var(--text);
    font-weight: 900;
  }
  .n { font-size: 0.8rem; line-height: 1; }
  .w { font-size: 0.5rem; letter-spacing: 0.04em; text-transform: uppercase; line-height: 1; }
  .dots { display: flex; flex-wrap: wrap; gap: 2px; justify-content: center; align-content: center; max-width: 100%; min-height: 8px; }
  .dots i { width: 6px; height: 6px; border-radius: 50%; background: currentColor; opacity: 0.9; }
  .dots i.off { background: transparent; border: 1px solid currentColor; opacity: 0.5; }
  .dots i.tick { background: var(--signal-hi); border-color: var(--signal-hi); opacity: 1; transform: scale(1.5); }
  .dots.dense i { width: 3px; height: 3px; }

  .cell.s-accent { background: var(--signal); border-color: var(--signal-hi); color: var(--signal-ink); }
  .cell.s-ghost { background: var(--bg); border-style: dashed; color: var(--dim); }
  .cell.s-silent { background: repeating-linear-gradient(135deg, var(--bg) 0 5px, var(--surface) 5px 10px); border-color: var(--line); color: var(--muted); }
  .cell.sel { box-shadow: 0 0 0 2px var(--bg), 0 0 0 4px var(--text); z-index: 1; }
  .cell.now { outline: 3px solid var(--text); outline-offset: 0; transform: scale(1.04); z-index: 2; }
  .edge { min-height: calc(var(--hit) * 1.1); border: 1px solid var(--line-hi); font-size: 1.4rem; font-weight: 900; background: var(--surface); }
</style>
