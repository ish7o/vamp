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
    background: none; border: 1px solid #333; color: #888;
    width: 1.8rem; height: 1.4rem; border-radius: 6px;
    font-size: 1rem; line-height: 1; cursor: pointer; transition: all 0.15s;
  }
  .edge button:hover:not(:disabled) { border-color: #555; color: #e0e0e0; }
  .edge button:disabled { opacity: 0.25; cursor: default; }
  .beat-grid {
    display: flex; gap: 4px; justify-content: center; flex-wrap: wrap; max-width: 340px;
  }
  .beat-cell {
    width: 38px; height: 38px; border-radius: 8px;
    border: 1px solid #333; cursor: pointer;
    display: flex; align-items: center; justify-content: center;
    font-size: 0.75rem; font-weight: 600; transition: all 0.1s;
  }
  .beat-cell:hover { border-color: #555; }
  .beat-cell.active { transform: scale(1.15); z-index: 1; }
  .beat-cell.state-silent { background: #141414; color: #3a3a3a; }
  .beat-cell.state-silent.active { border-color: #f04e4e; box-shadow: 0 0 8px #f04e4e44; }
  .beat-cell.state-accent { background: #f04e4e; border-color: #f04e4e; color: #fff; }
  .beat-cell.state-normal { background: #e0a020; border-color: #e0a020; color: #1a1a1a; }
  .beat-cell.state-ghost { background: #2a4a6a; border-color: #2a4a6a; color: #8ab; }
</style>
