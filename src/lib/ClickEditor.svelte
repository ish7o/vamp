<script lang="ts">
  import type { BeatGrid, BeatScope, ClickMacro } from '../domain/beatGrid.ts'
  import { MAX_CLICKS, MIN_CLICKS } from '../domain/constants.ts'

  let {
    grid,
    scope,
    onCount,
    onToggle,
    onMacro,
  }: {
    grid: BeatGrid
    /** Beat being edited; null = all beats. */
    scope: BeatScope
    onCount: (count: number) => void
    onToggle: (clickIndex: number) => void
    onMacro: (macro: ClickMacro) => void
  } = $props()

  const PRESETS = [
    { num: 1, label: '1/4' },
    { num: 2, label: '8th' },
    { num: 3, label: 'trip' },
    { num: 4, label: '16th' },
    { num: 5, label: 'quin' },
    { num: 6, label: 'sext' },
    { num: 7, label: 'sept' },
    { num: 8, label: '32nd' },
  ]

  // With scope null the first beat is shown; edits still go to every beat.
  let shown = $derived(grid[scope ?? 0] ?? grid[0])
  let count = $derived(shown?.clicks.length ?? 1)
  let mixed = $derived(scope === null && grid.some(b => b.clicks.length !== count))
</script>

<div>
  <div class="section-tag">
    Clicks · {scope === null ? 'All beats' : `Beat ${scope + 1}`}
  </div>
  <div class="clicks-bar" role="group" aria-label="Clicks per beat">
    {#each PRESETS as opt}
      <button
        type="button"
        class="click-btn"
        class:active={!mixed && count === opt.num}
        onclick={() => onCount(opt.num)}
      >
        <span class="click-num">{opt.num}</span>
        <span class="click-sub">{opt.label}</span>
      </button>
    {/each}
  </div>
</div>

<div class="sub-pattern-box">
  <div class="sub-pattern-header">
    <div class="count-stepper" role="group" aria-label="Exact click count">
      <button type="button" class="macro-pill" disabled={count <= MIN_CLICKS} onclick={() => onCount(count - 1)}>−</button>
      <span class="count-readout">{count} {count === 1 ? 'click' : 'clicks'}{mixed ? ' · beats differ' : ''}</span>
      <button type="button" class="macro-pill" disabled={count >= MAX_CLICKS} onclick={() => onCount(count + 1)}>+</button>
    </div>
    <div class="sub-pattern-macros">
      <button type="button" class="macro-pill" onclick={() => onMacro('all')}>ALL</button>
      <button type="button" class="macro-pill" onclick={() => onMacro('dotted')}>DOTTED</button>
      <button type="button" class="macro-pill" onclick={() => onMacro('shuffle')}>SHUFFLE</button>
      <button type="button" class="macro-pill" onclick={() => onMacro('upbeat')}>UPBEAT</button>
    </div>
  </div>
  <div class="sub-clicks-rack">
    {#each shown?.clicks ?? [] as isOn, s}
      <button
        type="button"
        class="sub-click-toggle"
        class:on={isOn}
        class:off={!isOn}
        onclick={() => onToggle(s)}
        aria-pressed={isOn}
      >
        <span class="sub-click-idx">{s + 1}</span>
        <span class="sub-click-status">{isOn ? 'ON' : 'OFF'}</span>
      </button>
    {/each}
  </div>
</div>

<style>
  .count-stepper {
    display: flex;
    align-items: center;
    gap: 0.35rem;
  }

  .count-stepper .macro-pill {
    font-size: 0.85rem;
    padding: 0.15rem 0.55rem;
  }

  .count-stepper .macro-pill:disabled {
    opacity: 0.3;
    cursor: default;
  }

  .count-readout {
    font-size: 0.72rem;
    font-weight: 900;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: var(--b-text-subtle);
    min-width: 5.5rem;
    text-align: center;
  }
</style>
