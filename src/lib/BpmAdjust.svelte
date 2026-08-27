<script lang="ts">
  import { onDestroy } from 'svelte'

  let {
    onMinus5,
    onMinus1,
    onTap,
    onPlus1,
    onPlus5,
  }: {
    onMinus5: () => void
    onMinus1: () => void
    onTap: () => void
    onPlus1: () => void
    onPlus5: () => void
  } = $props()

  let STEPS = $derived([
    { label: '−5', cb: onMinus5, coarse: true },
    { label: '−1', cb: onMinus1, coarse: false },
    { label: '+1', cb: onPlus1, coarse: false },
    { label: '+5', cb: onPlus5, coarse: true },
  ])

  // hold-to-repeat: tap fires once, holding keeps stepping with acceleration
  let holdTimer: number | null = null
  let suppressClick = false
  function startHold(e: PointerEvent, onDelta: () => void) {
    if (e.pointerType === 'mouse' && e.button !== 0) return
    suppressClick = true
    stopHold()
    onDelta() // immediate tap
    let n = 0
    const step = () => {
      n++
      onDelta()
      holdTimer = window.setTimeout(step, n < 3 ? 110 : n < 8 ? 80 : 55)
    }
    holdTimer = window.setTimeout(step, 400)
  }
  function stopHold() {
    if (holdTimer !== null) {
      clearTimeout(holdTimer)
      holdTimer = null
    }
  }
  // pointerdown already fired the action for mouse/touch; swallow the click so
  // it doesn't double-fire. Keyboard (Enter/Space) only fires click → allowed.
  function clickGuard(e: MouseEvent, onDelta: () => void) {
    if (suppressClick) {
      suppressClick = false
      return
    }
    onDelta()
  }
  onDestroy(stopHold)
</script>

<div class="bpm-adjust">
  {#each STEPS as s, i}
    {#if i === 2}
      <button class="step tap" onclick={onTap}>Tap</button>
    {/if}
    <button
      class="step"
      class:coarse={s.coarse}
      onpointerdown={(e) => startHold(e, s.cb)}
      onpointerup={stopHold}
      onpointercancel={stopHold}
      onpointerleave={stopHold}
      onclick={(e) => clickGuard(e, s.cb)}
    >
      {s.label}
    </button>
  {/each}
</div>

<style>
  .bpm-adjust {
    position: relative; z-index: 1;
    display: flex; gap: 0.4rem; align-items: center; justify-content: center;
    -webkit-user-select: none; user-select: none; touch-action: manipulation;
  }
  .bpm-adjust .step {
    background: none; border: 1px solid var(--border); color: var(--muted);
    font-family: Georgia, 'Times New Roman', serif;
    font-size: 1.1rem; cursor: pointer; width: 44px; height: 44px;
    border-radius: 8px; display: flex; align-items: center; justify-content: center;
    transition: background 0.15s, color 0.15s, border-color 0.15s;
    -webkit-touch-callout: none;
  }
  /* group coarse ramps away from the precision pair */
  .bpm-adjust .step.coarse:first-child { margin-right: 0.45rem; }
  .bpm-adjust .step.coarse:last-child { margin-left: 0.45rem; }
  .bpm-adjust .step.coarse { color: var(--brass); border-color: var(--border-hi); font-weight: 600; }
  .bpm-adjust .step:hover { background: var(--panel-2); color: var(--text); border-color: var(--border-hi); }
  .bpm-adjust .step.coarse:hover { color: var(--brass-hi); background: var(--panel-3); }
  .bpm-adjust .step:active { background: var(--panel-3); }
  .bpm-adjust .step.tap {
    width: auto; padding: 0 0.8rem; margin: 0 0.25rem;
    font-size: 0.85rem; color: var(--muted); border-style: dashed;
  }
  .bpm-adjust .step.tap:hover { color: var(--text); border-color: var(--border-hi); }
</style>