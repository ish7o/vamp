<script lang="ts">
  import type { BeatGrid, GridMode } from '../domain/beatGrid.ts'
  import { MAX_BLOCKS, MIN_BLOCKS } from '../domain/constants.ts'

  let {
    grid,
    currentBeat,
    currentSub = 0,
    running = false,
    mode,
    selected = null,
    onTap,
    onModeChange,
    onAppend,
    onRemoveLast,
  }: {
    grid: BeatGrid
    currentBeat: number
    currentSub?: number
    running?: boolean
    mode: GridMode
    /** Beat being edited in clicks mode; null = all beats. */
    selected?: number | null
    onTap: (index: number) => void
    onModeChange: (mode: GridMode) => void
    onAppend: () => void
    onRemoveLast: () => void
  } = $props()

  let canAdd = $derived(grid.length < MAX_BLOCKS)
  let canRemove = $derived(grid.length > MIN_BLOCKS)

  function badgeText(state: string): string {
    switch (state) {
      case 'accent': return 'ACC'
      case 'normal': return 'NORM'
      case 'ghost': return 'GHST'
      case 'silent': return 'MUTE'
      default: return 'NORM'
    }
  }
</script>

<div class="grid-container">
  <div class="grid-header">
    <span>Step Grid ({grid.length} Beats)</span>
    <div class="mode-toggle" role="group" aria-label="Tap action">
      <button type="button" class="mode-btn" class:active={mode === 'state'} onclick={() => onModeChange('state')}>Sound</button>
      <button type="button" class="mode-btn" class:active={mode === 'clicks'} onclick={() => onModeChange('clicks')}>Clicks</button>
    </div>
  </div>
  <div class="grid-rack">
    <button
      type="button"
      class="grid-edge-btn"
      title="Remove last beat"
      disabled={!canRemove}
      onclick={onRemoveLast}
    >−</button>

    <div class="cells-wrapper">
      {#each grid as cell, i}
        {@const isCurrentBeat = running && i === currentBeat}
        <button
          type="button"
          class="b-cell state-{cell.state}"
          class:active-pulse={isCurrentBeat}
          class:selected={mode === 'clicks' && selected === i}
          onclick={() => onTap(i)}
          aria-label="Beat {i + 1}, {cell.state}, {cell.clicks.length} clicks"
          aria-pressed={mode === 'clicks' ? selected === i : undefined}
        >
          <span class="cell-num">{i + 1}</span>
          <div class="cell-sub-dots" class:compact={cell.clicks.length > 8}>
            {#each cell.clicks as isMaskOn, d}
              {@const isLitDot = isCurrentBeat && d === currentSub && isMaskOn}
              <span
                class="sub-dot"
                class:accent-dot={d === 0}
                class:muted-dot={!isMaskOn}
                class:active-tick={isLitDot}
              ></span>
            {/each}
          </div>
          <span class="cell-state-badge">{badgeText(cell.state)}</span>
        </button>
      {/each}
    </div>

    <button
      type="button"
      class="grid-edge-btn"
      title="Append beat"
      disabled={!canAdd}
      onclick={onAppend}
    >+</button>
  </div>
  <div class="grid-hint">
    {#if mode === 'state'}
      Tap a beat to cycle its sound
    {:else}
      Tap a beat to edit its clicks{selected === null ? ' (editing all beats)' : ''}
    {/if}
  </div>
</div>

<style>
  .grid-container {
    display: flex;
    flex-direction: column;
    gap: 0.45rem;
    background: var(--b-surface, #121216);
    border: 1px solid var(--b-border, #2e2e34);
    padding: 0.65rem;
    width: 100%;
  }

  .grid-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-size: 0.72rem;
    color: var(--b-text-subtle, #d4d4d8);
    text-transform: uppercase;
    letter-spacing: 0.08em;
    font-weight: 800;
  }

  .mode-toggle {
    display: flex;
    border: 1px solid #3f3f46;
  }

  .mode-btn {
    background: none;
    border: none;
    color: var(--b-text-dim, #a1a1aa);
    font-family: var(--mono);
    font-size: 0.68rem;
    font-weight: 900;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    padding: 0.3rem 0.65rem;
    cursor: pointer;
  }

  .mode-btn.active {
    background: #ffffff;
    color: #000000;
  }

  .grid-hint {
    font-size: 0.66rem;
    color: var(--b-text-dim, #a1a1aa);
    letter-spacing: 0.04em;
  }

  .grid-rack {
    display: flex;
    align-items: stretch;
    gap: 0.45rem;
  }

  .grid-edge-btn {
    background: none;
    border: 1px solid #3f3f46;
    color: #ffffff;
    font-family: var(--mono);
    font-size: 1.25rem;
    font-weight: 900;
    width: 40px;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    transition: all 0.1s;
    user-select: none;
    -webkit-user-select: none;
    touch-action: manipulation;
  }

  .grid-edge-btn:hover:not(:disabled) {
    border-color: #ffffff;
    background: var(--b-surface-alt, #1a1a20);
  }

  .grid-edge-btn:disabled {
    opacity: 0.25;
    cursor: default;
  }

  .cells-wrapper {
    flex: 1;
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(42px, 1fr));
    gap: 0.35rem;
  }

  .b-cell {
    background: var(--b-normal-cell, #27272a);
    border: 2px solid var(--b-border-hi, #52525b);
    color: #ffffff;
    font-family: var(--mono);
    min-height: 56px;
    gap: 0.15rem;
    cursor: pointer;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: space-between;
    padding: 0.4rem 0.15rem;
    transition: transform 0.05s;
    user-select: none;
    -webkit-user-select: none;
    touch-action: manipulation;
  }

  .b-cell .cell-num {
    font-size: 1rem;
    font-weight: 900;
    line-height: 1;
  }

  .b-cell .cell-state-badge {
    font-size: 0.58rem;
    font-weight: 900;
    letter-spacing: 0.05em;
    text-transform: uppercase;
  }

  .cell-sub-dots {
    display: flex;
    gap: 3px;
    align-items: center;
    justify-content: center;
    margin: 0.15rem 0;
    max-width: 100%;
    flex-wrap: wrap;
  }

  .cell-sub-dots.compact {
    gap: 2px;
  }

  .cell-sub-dots.compact .sub-dot {
    width: 3px;
    height: 3px;
  }

  .sub-dot {
    width: 5px;
    height: 5px;
    border-radius: 1px;
    background: currentColor;
    opacity: 0.35;
    transition: transform 0.05s, opacity 0.05s;
  }

  .sub-dot.accent-dot {
    opacity: 0.85;
  }

  .sub-dot.muted-dot {
    opacity: 0.2;
    background: transparent !important;
    border: 1px dashed var(--b-text-dim, #a1a1aa);
  }

  .sub-dot.active-tick {
    background: var(--b-signal, #f59e0b) !important;
    opacity: 1 !important;
    transform: scale(1.4);
  }

  .b-cell.state-accent {
    background: var(--b-accent-cell, #f59e0b);
    border-color: var(--b-signal-hi, #fbbf24);
    color: #000000;
  }

  .b-cell.state-normal {
    background: var(--b-normal-cell, #27272a);
    border-color: #3f3f46;
    color: #ffffff;
  }

  .b-cell.state-normal .cell-state-badge {
    color: var(--b-text-subtle, #d4d4d8);
  }

  .b-cell.state-ghost {
    background: var(--b-ghost-cell, #141417);
    border-color: #52525b;
    border-style: dashed;
    color: var(--b-text-subtle, #d4d4d8);
  }

  .b-cell.state-silent {
    background: var(--b-silent-cell, #09090b);
    border-color: #27272a;
    color: var(--b-text-muted, #71717a);
  }

  .b-cell.selected {
    outline: 2px dashed var(--b-signal-hi, #fbbf24);
    outline-offset: 2px;
    z-index: 1;
  }

  .b-cell.active-pulse {
    outline: 3px solid #ffffff;
    transform: scale(1.05);
    z-index: 2;
  }
</style>
