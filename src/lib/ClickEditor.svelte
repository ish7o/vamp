<script lang="ts">
  import { MAX_CLICKS, MIN_CLICKS } from '../domain/constants.ts'
  import { useCtrl, type BarModel } from './ctrl.ts'
  const ctrl = useCtrl()

  /** The bar to edit (the Deck's unless a preset draft is passed) and whether to teach the hold. */
  let { bar = ctrl.deck, hint = true }: { bar?: BarModel; hint?: boolean } = $props()

  // The earliest selected beat's clicks are shown; edits copy its whole pattern to every selected beat.
  // Without a selection beat 1 is shown and edits apply to every beat.
  const selection = $derived(bar.selection)
  const shown = $derived(bar.grid[bar.focus])
  const count = $derived(shown?.clicks.length ?? 1)
  const who = $derived(
    selection.length === 0 ? 'every beat' : selection.length === 1 ? `beat ${selection[0] + 1}` : `beats ${selection.map((i) => i + 1).join(', ')}`,
  )

  // The hint line keeps its space while it can still appear in this visit, so showing or hiding it never
  // moves anything; it takes no space once the user learned the hold before the editor opened.
  // svelte-ignore state_referenced_locally
  const hintRoom = hint && !ctrl.ui.holdLearned

  // Click tiles are grouped into balanced rows (4 -> 2 + 2, 7 -> 4 + 3) instead of wrapping raggedly. The
  // - / + buttons sit at the far right: side by side when the tiles fit on one row, otherwise stacked
  // (+ over -) beside the tile rows.
  const TILE_MIN = 34
  const GAP = 4
  let padW = $state(0)
  let btnW = $state(44)
  const layout = $derived.by(() => {
    const n = count
    // Before the first measurement assume one row, so a parent sliding this open sizes it close to final.
    if (padW === 0) return { stacked: false, cols: Math.max(n, 1) }
    const perRowInline = Math.floor((padW - (2 * btnW + GAP) - GAP + GAP) / (TILE_MIN + GAP))
    if (n <= perRowInline) return { stacked: false, cols: Math.max(n, 1) }
    const perRow = Math.max(1, Math.floor((padW - btnW - GAP + GAP) / (TILE_MIN + GAP)))
    const rows = Math.max(2, Math.ceil(n / perRow))
    return { stacked: true, cols: Math.ceil(n / rows) }
  })
</script>

<section class="editor tone-pattern" aria-label="Edit the clicks of {who}">
  {#if hintRoom}
    <p class="learn" class:gone={ctrl.ui.holdLearned} aria-hidden={ctrl.ui.holdLearned}>Hold a beat to edit its clicks</p>
  {/if}
  <div class="pad" bind:clientWidth={padW}>
    {#if shown}
      <div class="clicks" data-tour={bar === ctrl.deck ? 'clicks' : undefined} role="group" aria-label="Which clicks sound in {who}" style="--cols: {layout.cols}">
        {#each shown.clicks as on, j (j)}
          <button
            type="button"
            class="click"
            class:on
            aria-pressed={on}
            aria-label="Click {j + 1}, {on ? 'sounding' : 'silent'}"
            onclick={() => bar.toggleClick(j)}
          >{j + 1}</button>
        {/each}
      </div>
    {/if}
    <div class="ctl" class:stacked={layout.stacked} data-tour={bar === ctrl.deck ? 'click-count' : undefined} role="group" aria-label="Clicks in {who}">
      <button type="button" bind:clientWidth={btnW} aria-label="Fewer clicks" disabled={count <= MIN_CLICKS} onclick={() => bar.stepClicks(-1)}>−</button>
      <button type="button" aria-label="More clicks" disabled={count >= MAX_CLICKS} onclick={() => bar.stepClicks(1)}>+</button>
    </div>
  </div>
</section>

<style>
  .editor { display: flex; flex-direction: column; gap: 4px; }
  .learn { font-size: 0.7rem; line-height: 1; color: var(--dim); }
  .learn.gone { visibility: hidden; }
  .pad { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 4px; align-items: stretch; }
  .clicks { display: grid; grid-template-columns: repeat(var(--cols), minmax(0, calc(var(--hit) * 1.1))); grid-auto-rows: var(--hit); gap: 4px; justify-content: start; align-content: start; }
  .ctl { display: flex; gap: 4px; }
  .ctl button { width: var(--hit); min-height: var(--hit); border: 1px solid var(--line-hi); background: var(--surface); font-size: 1.4rem; font-weight: 900; color: var(--tone-text, var(--text)); }
  .ctl button:active:not(:disabled) { background: var(--text); color: var(--bg); }
  .ctl.stacked { flex-direction: column-reverse; }
  .ctl.stacked button { flex: 1; }
  .click {
    border: 2px solid var(--line); color: var(--muted);
    background: repeating-linear-gradient(135deg, var(--bg) 0 5px, var(--surface) 5px 10px);
    font-size: 0.8rem; font-weight: 900; font-variant-numeric: tabular-nums;
  }
  .click.on { background: var(--signal); border-color: var(--signal-hi); color: var(--signal-ink); }
</style>
