<script lang="ts">
  import type { BeatGrid } from '../domain/beatGrid.ts'
  import { MAX_BLOCKS, MIN_BLOCKS } from '../domain/constants.ts'

  let { grid, currentBeat, onCycle, onPrepend, onAppend, onRemoveFirst, onRemoveLast }: {
    grid: BeatGrid
    currentBeat: number
    onCycle: (index: number) => void
    onPrepend: () => void
    onAppend: () => void
    onRemoveFirst: () => void
    onRemoveLast: () => void
  } = $props()

  let canAdd = $derived(grid.length < MAX_BLOCKS)
  let canRemove = $derived(grid.length > MIN_BLOCKS)
</script>

<div class="block-row">
  <div class="edge">
    <button title="Add block before" disabled={!canAdd} onclick={onPrepend}>+</button>
    <button title="Remove first block" disabled={!canRemove} onclick={onRemoveFirst}>−</button>
  </div>

  <div class="beat-grid">
    {#each grid as cell, i}
      <button
        class="beat-cell state-{cell}"
        class:active={i === currentBeat}
        onclick={() => onCycle(i)}
      >
        {i + 1}
      </button>
    {/each}
  </div>

  <div class="edge">
    <button title="Add block after" disabled={!canAdd} onclick={onAppend}>+</button>
    <button title="Remove last block" disabled={!canRemove} onclick={onRemoveLast}>−</button>
  </div>
</div>

<style>
  .block-row {
    display: flex; align-items: center; justify-content: center; gap: 0.5rem;
  }
  .edge {
    display: flex; flex-direction: column; gap: 0.3rem;
  }
  .edge button {
    background: none; border: 1px solid var(--border); color: var(--muted);
    width: 1.8rem; height: 1.4rem; border-radius: 5px;
    font-size: 1rem; line-height: 1; cursor: pointer; transition: all 0.15s;
    -webkit-user-select: none; user-select: none; touch-action: manipulation;
    -webkit-touch-callout: none;
  }
  .edge button:hover:not(:disabled) { border-color: var(--border-hi); color: var(--text); }
  .edge button:disabled { opacity: 0.25; cursor: default; }
  .beat-grid {
    display: flex; gap: 4px; justify-content: center; flex-wrap: wrap; max-width: 340px;
    -webkit-user-select: none; user-select: none; touch-action: manipulation;
  }
  .beat-cell {
    width: 38px; height: 38px; border-radius: 6px;
    border: 1px solid var(--border); cursor: pointer;
    display: flex; align-items: center; justify-content: center;
    font-family: Georgia, 'Times New Roman', serif;
    font-size: 0.75rem; font-weight: 600; transition: all 0.1s;
    -webkit-user-select: none; user-select: none; touch-action: manipulation;
    -webkit-touch-callout: none;
  }
  .beat-cell:hover { border-color: var(--border-hi); }
  .beat-cell.active { transform: scale(1.15); z-index: 1; }
  .beat-cell.state-silent { background: var(--panel-2); color: var(--dim); }
  .beat-cell.state-silent.active { border-color: var(--accent); box-shadow: 0 0 8px color-mix(in srgb, var(--accent) 35%, transparent); }
  .beat-cell.state-accent { background: var(--accent); border-color: var(--accent); color: var(--on-accent); }
  .beat-cell.state-normal { background: var(--brass); border-color: var(--brass); color: var(--on-accent); }
  .beat-cell.state-ghost { background: var(--ghost-bg); border-color: var(--ghost-bg); color: var(--ghost-fg); }
</style>
