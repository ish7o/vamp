<script lang="ts">
  import { onDestroy } from 'svelte'

  export interface TempoStep {
    label: string
    cb: () => void
    coarse?: boolean
  }

  let { steps }: { steps: TempoStep[] } = $props()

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

<div class="steps-col">
  {#each steps as s}
    <button
      type="button"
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
  .steps-col {
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
    -webkit-user-select: none; user-select: none; touch-action: manipulation;
  }
  .steps-col .step {
    background: none; border: 1px solid var(--border); color: var(--muted);
    font-family: Georgia, 'Times New Roman', serif;
    font-size: 1.1rem; cursor: pointer; width: 44px; height: 44px;
    border-radius: 8px; display: flex; align-items: center; justify-content: center;
    transition: background 0.15s, color 0.15s, border-color 0.15s;
    -webkit-touch-callout: none;
    -webkit-user-select: none; user-select: none; touch-action: manipulation;
  }
  .steps-col .step.coarse { color: var(--brass); border-color: var(--border-hi); font-weight: 600; }
  .steps-col .step:hover { background: var(--panel-2); color: var(--text); border-color: var(--border-hi); }
  .steps-col .step.coarse:hover { color: var(--brass-hi); background: var(--panel-3); }
  .steps-col .step:active { background: var(--panel-3); }
</style>