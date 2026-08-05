<script lang="ts">
  import { italianMark } from '../domain/bpm.ts'

  let {
    state,
    currentBeat,
    onMinus5,
    onMinus1,
    onPlus1,
    onPlus5,
    onWheel,
    onDragDelta,
  }: {
    state: { bpm: number; running: boolean }
    currentBeat: number
    onMinus5: () => void
    onMinus1: () => void
    onPlus1: () => void
    onPlus5: () => void
    onWheel: (event: WheelEvent) => void
    onDragDelta: (delta: number) => void
  } = $props()

  let ringEl: HTMLDivElement
  let dragging = false
  let lastY = 0
  let distAccum = 0
  let pendingChange = 0
  let rafId: number | null = null
  let vel = 0 // upward velocity in px/ms (up = +)
  let lastMoveTime = 0
  const STEP_PX = 10 // px of vertical swipe per 1 BPM
  const FLICK_THRESHOLD = 0.4 // px/ms needed to trigger momentum

  /** Coalesce BPM changes to once per animation frame instead of once per
   *  pointermove, so a fast swipe doesn't flood the parent with state updates. */
  function flushPending() {
    if (pendingChange !== 0) {
      onDragDelta(pendingChange)
      pendingChange = 0
    }
    rafId = null
  }

  function onPointerDown(e: PointerEvent) {
    if (e.pointerType === 'mouse' && e.button !== 0) return
    dragging = true
    distAccum = 0
    pendingChange = 0
    vel = 0
    lastY = e.clientY
    lastMoveTime = performance.now()
    ringEl.setPointerCapture(e.pointerId)
  }

  /** Momentum: after a fast flick the BPM keeps moving past the screen edge
   *  (where the finger has to stop), decaying smoothly. Total travel is no
   *  longer bounded by physical swipe distance. */
  function startMomentum(startVel: number) {
    let dist = 0
    let v = startVel
    let prev = performance.now()
    function step(now: number) {
      const dt = Math.min(now - prev, 60)
      prev = now
      dist += v * dt
      v *= Math.pow(0.9, dt / 12) // decay
      while (dist >= STEP_PX) { dist -= STEP_PX; pendingChange++ }
      while (dist <= -STEP_PX) { dist += STEP_PX; pendingChange-- }
      if (pendingChange !== 0) {
        onDragDelta(pendingChange)
        pendingChange = 0
      }
      if (Math.abs(dist) >= STEP_PX || Math.abs(v) >= FLICK_THRESHOLD * 0.1) {
        requestAnimationFrame(step)
      }
    }
    requestAnimationFrame(step)
  }

  function onPointerMove(e: PointerEvent) {
    if (!dragging) return
    const now = performance.now()
    const dt = now - lastMoveTime
    if (dt > 0) {
      vel = (lastY - e.clientY) / dt // upward +, matches the sw/scroll direction
      lastMoveTime = now
    }
    const dy = lastY - e.clientY // up = positive = faster
    lastY = e.clientY
    distAccum += dy
    while (distAccum >= STEP_PX) { distAccum -= STEP_PX; pendingChange++ }
    while (distAccum <= -STEP_PX) { distAccum += STEP_PX; pendingChange-- }
    if (rafId === null) rafId = requestAnimationFrame(flushPending)
  }

  function onPointerUp() {
    const wasDragging = dragging
    dragging = false
    if (rafId !== null) {
      cancelAnimationFrame(rafId)
      rafId = null
      flushPending()
    }
    if (wasDragging && Math.abs(vel) > FLICK_THRESHOLD) {
      startMomentum(vel * 0.6)
    }
  }

  // dial tick marks around the rim
  const TICKS = Array.from({ length: 12 }, (_, i) => {
    const a = ((i * 30 - 90) * Math.PI) / 180
    return {
      x1: 100 + 84 * Math.cos(a),
      y1: 100 + 84 * Math.sin(a),
      x2: 100 + 92 * Math.cos(a),
      y2: 100 + 92 * Math.sin(a),
    }
  })
</script>

<div class="bpm-section">
  <div
    class="bpm-ring"
    class:active={state.running}
    bind:this={ringEl}
    role="slider"
    tabindex="0"
    aria-label="BPM"
    aria-valuemin="20"
    aria-valuemax="300"
    aria-valuenow={state.bpm}
    title="Swipe up/down to set BPM, or scroll"
    onwheel={onWheel}
    onpointerdown={onPointerDown}
    onpointermove={onPointerMove}
    onpointerup={onPointerUp}
    onpointercancel={onPointerUp}
  >
    <svg viewBox="0 0 200 200">
      <circle class="track" cx="100" cy="100" r="90" />
      {#each TICKS as t}
        <line class="tick" x1={t.x1} y1={t.y1} x2={t.x2} y2={t.y2} />
      {/each}
      <circle class="fill" cx="100" cy="100" r="90"
        style="stroke-dashoffset: {565.48 - (state.bpm - 20) / 280 * 565.48}"
      />
    </svg>
    <div class="bpm-inner">
      <div class="bpm-value">{state.bpm}</div>
      <div class="bpm-label">BPM</div>
      <div class="bpm-italian">{italianMark(state.bpm)}</div>
    </div>
  </div>
  <div class="bpm-adjust">
    <button onclick={onMinus5}>−5</button>
    <button onclick={onMinus1}>−</button>
    <span class="bpm-current">{state.bpm}</span>
    <button onclick={onPlus1}>+</button>
    <button onclick={onPlus5}>+5</button>
  </div>
</div>

<style>
  .bpm-section {
    position: relative; z-index: 1;
    display: flex; flex-direction: column; align-items: center; gap: 0.5rem; padding-top: 1rem;
  }
  .bpm-ring {
    position: relative; width: 220px; height: 220px;
    display: flex; align-items: center; justify-content: center;
    cursor: grab; touch-action: none; user-select: none; -webkit-user-select: none;
  }
  .bpm-ring:active { cursor: grabbing; }
  .bpm-ring svg {
    position: absolute; inset: 0; width: 100%; height: 100%; transform: rotate(-90deg);
  }
  .bpm-ring svg circle { fill: none; stroke-width: 4; }
  .bpm-ring svg .track { stroke: #332c22; }
  .bpm-ring svg .tick { stroke: #b08d4f; stroke-width: 2; opacity: 0.55; }
  .bpm-ring svg .fill {
    stroke: #c9a463; stroke-dasharray: 565.48; stroke-linecap: round;
    transition: stroke-dashoffset 0.15s;
  }
  .bpm-ring.active svg .fill { stroke: #b3352b; }
  .bpm-inner {
    display: flex; flex-direction: column; align-items: center; z-index: 1;
  }
  .bpm-value {
    font-family: Georgia, 'Times New Roman', serif;
    font-size: 4rem; font-weight: 700; letter-spacing: 0; line-height: 1;
    color: #ece4d2;
  }
  .bpm-label {
    font-size: 0.72rem; color: #b08d4f; text-transform: uppercase; letter-spacing: 0.28em;
    margin-top: 0.2rem;
  }
  .bpm-italian {
    font-family: Georgia, 'Times New Roman', serif;
    font-size: 1rem; color: #b3352b; font-style: italic; margin-top: 0.15rem;
  }
  .bpm-adjust {
    position: relative; z-index: 1;
    display: flex; gap: 0.75rem; align-items: center; margin-top: 0.25rem;
  }
  .bpm-adjust button {
    background: none; border: 1px solid #3a322a; color: #a3967a;
    font-family: Georgia, 'Times New Roman', serif;
    font-size: 1.1rem; cursor: pointer; width: 44px; height: 44px;
    border-radius: 8px; display: flex; align-items: center; justify-content: center;
    transition: background 0.15s, color 0.15s, border-color 0.15s;
  }
  .bpm-adjust button:hover { background: #1c1915; color: #e8e4da; border-color: #6a5c42; }
  .bpm-adjust button:active { background: #26211a; }
  .bpm-adjust .bpm-current {
    font-family: Georgia, 'Times New Roman', serif;
    font-size: 1.1rem; font-weight: 600; min-width: 3rem; text-align: center;
    color: #ece4d2;
  }
</style>