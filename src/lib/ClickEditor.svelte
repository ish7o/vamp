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

  // Click tiles are grouped into balanced rows (4 -> 2 + 2, 7 -> 4 + 3) instead of wrapping raggedly. The
  // - / + buttons sit at the far right: side by side when the tiles fit on one row, otherwise stacked
  // (+ over -) beside the tile rows.
  const TILE_MIN = 34
  const GAP = 4
  let padW = $state(0)
  let btnW = $state(44)
  const layout = $derived.by(() => {
    const n = shown?.clicks.length ?? 1
    const perRowInline = Math.floor((padW - (2 * btnW + GAP) - GAP + GAP) / (TILE_MIN + GAP))
    if (mixedClicks || n <= perRowInline) return { stacked: false, cols: Math.max(n, 1) }
    const perRow = Math.max(1, Math.floor((padW - btnW - GAP + GAP) / (TILE_MIN + GAP)))
    const rows = Math.max(2, Math.ceil(n / perRow))
    return { stacked: true, cols: Math.ceil(n / rows) }
  })
</script>

<section class="editor" aria-label="Edit {scope === null ? 'all beats' : `beat ${scope + 1}`}">
  <div class="who">
    <div class="seg" role="group" aria-label="What to edit">
      <button type="button" class:on={scope === null} aria-pressed={scope === null} onclick={() => ctrl.act.selectBeat(null)}>All beats</button>
      <button type="button" class:on={scope !== null} aria-pressed={scope !== null} disabled={scope === null}>{scope === null ? 'One beat' : `Beat ${scope + 1}`}</button>
    </div>
    <div class="seg" role="group" aria-label="Sound">
      {#each STATES as s (s.id)}
        <button type="button" class:on={activeState === s.id} aria-pressed={activeState === s.id} onclick={() => ctrl.act.setBeatState(s.id)}>{s.label}</button>
      {/each}
    </div>
  </div>

  <div class="pad" bind:clientWidth={padW}>
    {#if mixedClicks}
      <p class="hint">Beats have different click counts. Pick a count to set them all.</p>
    {:else if shown}
      <div class="clicks" role="group" aria-label="Which clicks sound" style="--cols: {layout.cols}">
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
    <div class="ctl" class:stacked={layout.stacked} role="group" aria-label="Clicks in {scope === null ? 'every beat' : `beat ${scope + 1}`}">
      <button type="button" bind:clientWidth={btnW} aria-label="Fewer clicks" disabled={count !== null && count <= MIN_CLICKS} onclick={() => ctrl.act.stepClicks(-1)}>−</button>
      <button type="button" aria-label="More clicks" disabled={count !== null && count >= MAX_CLICKS} onclick={() => ctrl.act.stepClicks(1)}>+</button>
    </div>
  </div>
</section>

<style>
  .editor { display: flex; flex-direction: column; gap: 4px; }
  .who { display: grid; grid-template-columns: minmax(0, 2fr) minmax(0, 4fr); gap: 12px; }
  .seg > button { font-size: 0.68rem; padding-inline: 2px; }
  .seg > button:disabled { opacity: 1; color: var(--muted); }
  .pad { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 4px; align-items: stretch; }
  .clicks { display: grid; grid-template-columns: repeat(var(--cols), minmax(0, calc(var(--hit) * 1.1))); grid-auto-rows: var(--hit); gap: 4px; justify-content: start; align-content: start; }
  .ctl { display: flex; gap: 4px; }
  .ctl button { width: var(--hit); min-height: var(--hit); border: 1px solid var(--line-hi); background: var(--surface); font-size: 1.4rem; font-weight: 900; }
  .ctl button:active:not(:disabled) { background: var(--text); color: var(--bg); }
  .ctl.stacked { flex-direction: column-reverse; }
  .ctl.stacked button { flex: 1; }
  .click {
    border: 2px solid var(--line); color: var(--muted);
    background: repeating-linear-gradient(135deg, var(--bg) 0 5px, var(--surface) 5px 10px);
    font-size: 0.8rem; font-weight: 900; font-variant-numeric: tabular-nums;
  }
  .click.on { background: var(--signal); border-color: var(--signal-hi); color: var(--signal-ink); }
  .hint { font-size: 0.7rem; color: var(--dim); min-height: var(--hit); display: flex; align-items: center; }
</style>
