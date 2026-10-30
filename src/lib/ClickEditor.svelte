<script lang="ts">
  import { MAX_CLICKS, MIN_BLOCKS, MIN_CLICKS } from '../domain/constants.ts'
  import { useCtrl } from './ctrl.ts'
  const ctrl = useCtrl()

  const STATES = [
    { id: 'accent', label: 'Accent' },
    { id: 'normal', label: 'Normal' },
    { id: 'ghost', label: 'Quiet' },
    { id: 'silent', label: 'Off' },
  ] as const

  const scope = $derived(ctrl.view.scope)
  // The beat whose clicks are shown: the selected one, or beat 1 while editing all beats.
  const shown = $derived(scope === null ? ctrl.state.grid[0] : ctrl.state.grid[scope])
  const count = $derived(scope === null ? ctrl.view.uniformClicks : (shown?.clicks.length ?? 1))
  const activeState = $derived(scope === null ? ctrl.view.uniformState : (shown?.state ?? null))
  const mixedClicks = $derived(scope === null && ctrl.view.uniformClicks === null)
</script>

<section class="editor" aria-label="Edit {scope === null ? 'all beats' : `beat ${scope + 1}`}">
  <div class="who">
    <div class="label">
      <b>{scope === null ? 'All beats' : `Beat ${scope + 1}`}</b>
      {#if scope !== null}
        <button type="button" class="chip" onclick={() => ctrl.act.selectBeat(null)}>All beats</button>
        <button
          type="button"
          class="chip remove"
          aria-label="Remove beat {scope + 1}"
          disabled={ctrl.state.grid.length <= MIN_BLOCKS}
          onclick={() => ctrl.act.removeBeatAt(scope)}
        >×</button>
      {/if}
    </div>
    <div class="stepper" role="group" aria-label="Clicks in {scope === null ? 'every beat' : `beat ${scope + 1}`}">
      <button type="button" aria-label="Fewer clicks" disabled={count !== null && count <= MIN_CLICKS} onclick={() => ctrl.act.stepClicks(-1)}>−</button>
      <output>{count === null ? 'Mixed' : `${count} click${count === 1 ? '' : 's'}`}</output>
      <button type="button" aria-label="More clicks" disabled={count !== null && count >= MAX_CLICKS} onclick={() => ctrl.act.stepClicks(1)}>+</button>
    </div>
  </div>

  <div class="seg" role="group" aria-label="Sound">
    {#each STATES as s (s.id)}
      <button type="button" class:on={activeState === s.id} aria-pressed={activeState === s.id} onclick={() => ctrl.act.setBeatState(s.id)}>{s.label}</button>
    {/each}
  </div>

  {#if mixedClicks}
    <p class="hint">Beats have different click counts. Pick a count to set them all.</p>
  {:else if shown}
    <div class="clicks" role="group" aria-label="Which clicks sound">
      {#each shown.clicks as on, j (j)}
        <button
          type="button"
          class="click"
          class:on
          aria-pressed={on}
          aria-label="Click {j + 1}, {on ? 'sounding' : 'silent'}"
          onclick={() => ctrl.act.toggleClick(j)}
        ><span class="dot"></span></button>
      {/each}
    </div>
  {/if}
</section>

<style>
  .editor { display: flex; flex-direction: column; gap: 3px; border-top: 1px solid var(--line-hi); padding-top: 4px; }
  .who { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 6px; align-items: center; }
  .label { display: flex; align-items: center; gap: 8px; min-width: 0; }
  .who b { font-size: 0.78rem; letter-spacing: 0.06em; text-transform: uppercase; color: var(--signal); white-space: nowrap; }
  .who .chip {
    min-height: var(--hit); padding: 0 10px;
    border: 1px solid var(--line-hi); font-size: 0.65rem; font-weight: 800; text-transform: uppercase; white-space: nowrap;
  }
  .who .chip.remove { width: var(--hit); padding: 0; font-size: 1.1rem; }
  .who .chip:disabled { opacity: 0.35; }
  .who .stepper { width: calc(var(--hit) * 3.5); }
  .stepper output { display: flex; align-items: center; justify-content: center; font-size: 0.72rem; font-weight: 900; font-variant-numeric: tabular-nums; text-align: center; border-inline: 1px solid var(--line); }
  .seg > button { font-size: 0.72rem; }
  .clicks { display: flex; flex-wrap: wrap; }
  .click { flex: 0 0 var(--hit); min-height: var(--hit); display: flex; align-items: center; justify-content: center; }
  .dot { width: 20px; height: 20px; border-radius: 50%; border: 2px solid var(--line-hi); }
  .click.on .dot { background: var(--signal); border-color: var(--signal-hi); }
  .hint { font-size: 0.7rem; color: var(--dim); min-height: var(--hit); display: flex; align-items: center; }
</style>
