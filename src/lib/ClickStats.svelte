<script lang="ts">
  import type { ClockStats } from '../audio/clock.ts'

  let { stats }: { stats: ClockStats | null } = $props()

  let status = $derived.by(() => {
    if (!stats || stats.intervals.length < 2) return { text: '—', warn: false }
    const recent = stats.intervals.slice(-8)
    const avg = recent.reduce((a, b) => a + b, 0) / recent.length
    const delta = avg - stats.expectedIntervalMs
    if (Math.abs(delta) < 0.5) return { text: 'Steady', warn: false }
    return delta > 0
      ? { text: `Dragging +${delta.toFixed(1)} ms`, warn: true }
      : { text: `Rushing ${delta.toFixed(1)} ms`, warn: true }
  })

  let late = $derived(stats && stats.lateClicks > 0)
  let shown = $derived(stats ? stats.intervals.slice(-12) : [])
</script>

<div class="click-stats">
  <div class="control-row">
    <span class="unit label">Click intervals</span>
    <span class="unit">
      {stats ? `${stats.expectedIntervalMs.toFixed(1)} ms` : '—'}
    </span>
  </div>
  <div class="control-row">
    <span class="unit label">Status</span>
    <span class:bad-warn={status.warn} class:ok={!status.warn}>{status.text}</span>
  </div>
  <div class="log">
    {#if shown.length === 0}
      <span class="muted">Start the metronome to record click intervals…</span>
    {:else}
      {#each shown as ms, i}
        <span class="sample">{ms.toFixed(1)}</span>
      {/each}
    {/if}
  </div>
  {#if late}
    <div class="warn">
      {stats!.lateClicks} click(s) scheduled late (max {stats!.maxLateMs.toFixed(0)} ms) — queue starvation detected.
    </div>
  {/if}
</div>

<style>
  .click-stats {
    display: flex; flex-direction: column; gap: 0.5rem;
  }
  .control-row {
    display: flex; justify-content: space-between; align-items: center; gap: 0.75rem;
  }
  .control-row label { font-size: 0.8rem; color: #888; }
  .unit { font-size: 0.75rem; color: #555; }
  .unit.label { color: #666; }
  .ok { font-size: 0.75rem; color: #6abf6a; }
  .bad-warn { font-size: 0.75rem; color: #f0a020; }
  .log {
    display: flex; flex-wrap: wrap; gap: 3px;
    font-family: ui-monospace, monospace; font-size: 0.7rem; color: #aaa;
  }
  .sample { background: #1a1a1a; padding: 2px 5px; border-radius: 4px; }
  .muted { color: #555; font-family: inherit; }
  .warn { font-size: 0.72rem; color: #f0a020; }
</style>
