<script lang="ts">
  import { MAX_CLICKS, MIN_CLICKS } from '../domain/constants.ts'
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
    <div class="seg" role="group" aria-label="What to edit">
      <button type="button" class:on={scope === null} aria-pressed={scope === null} onclick={() => ctrl.act.selectBeat(null)}>All beats</button>
      <button type="button" class:on={scope !== null} aria-pressed={scope !== null} disabled={scope === null}>{scope === null ? 'One beat' : `Beat ${scope + 1}`}</button>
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
        >{j + 1}</button>
      {/each}
    </div>
  {/if}
</section>

<style>
  .editor { display: flex; flex-direction: column; gap: 4px; }
  .who { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 6px; align-items: stretch; }
  .stepper output { display: flex; align-items: center; justify-content: center; font-size: 0.72rem; font-weight: 900; font-variant-numeric: tabular-nums; text-align: center; border-inline: 1px solid var(--line); }
  .seg > button { font-size: 0.72rem; }
  .seg > button:disabled { opacity: 1; color: var(--muted); }
  .clicks { display: grid; grid-template-columns: repeat(auto-fill, minmax(var(--hit), 1fr)); gap: 4px; }
  .click {
    min-height: var(--hit); border: 2px solid var(--line); color: var(--muted);
    background: repeating-linear-gradient(135deg, var(--bg) 0 5px, var(--surface) 5px 10px);
    font-size: 0.8rem; font-weight: 900; font-variant-numeric: tabular-nums;
  }
  .click.on { background: var(--signal); border-color: var(--signal-hi); color: var(--signal-ink); }
  .hint { font-size: 0.7rem; color: var(--dim); min-height: var(--hit); display: flex; align-items: center; }
</style>
