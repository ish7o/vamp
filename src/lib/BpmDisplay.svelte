<script lang="ts">
  import { italianMark } from '../domain/bpm.ts'

  let {
    dial,
    onMinus5,
    onMinus1,
    onPlus1,
    onPlus5,
    onWheel,
    onDragDelta,
  }: {
    dial: { bpm: number; running: boolean }
    onMinus5: () => void
    onMinus1: () => void
    onPlus1: () => void
    onPlus5: () => void
    onWheel: (event: WheelEvent) => void
    onDragDelta: (delta: number) => void
  } = $props()

  let ringEl: HTMLDivElement
  let dragging = $state(false)
  let lastY = 0
  let distAccum = 0
  let pendingChange = 0
  let rafId: number | null = null
  let vel = 0 // upward velocity in px/ms (up = +)
  let lastMoveTime = 0
  const STEP_PX = 10 // px of vertical swipe per 1 BPM
  const FLICK_THRESHOLD = 0.4 // px/ms needed to trigger momentum

  // number + needle track the current BPM directly — instant, no animation lag
  let dispBpm = $derived(dial.bpm)
  // 20 BPM → -135°, 300 BPM → +135° (270° sweep around the dial)
  let needleAngle = $derived((dial.bpm - 20) / 280 * 270 - 135)
  // stop posts at the two travel extremes (same radius as the needle tip)
  function stop(deg: number) {
    const a = (deg * Math.PI) / 180
    return { x: 100 + 76 * Math.sin(a), y: 100 - 76 * Math.cos(a) }
  }
  const STOP_LOW = stop(-135)
  const STOP_HIGH = stop(135)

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
</script>

<div class="bpm-section">
  <div
    class="bpm-ring"
    class:active={dial.running}
    bind:this={ringEl}
    role="slider"
    tabindex="0"
    aria-label="BPM"
    aria-valuemin="20"
    aria-valuemax="300"
    aria-valuenow={dial.bpm}
    title="Swipe up/down to set BPM, or scroll"
    onwheel={onWheel}
    onpointerdown={onPointerDown}
    onpointermove={onPointerMove}
    onpointerup={onPointerUp}
    onpointercancel={onPointerUp}
  >
    <svg viewBox="0 0 200 200">
      <g
        class="needle-g"
        class:dragging
        style="transform: rotate({needleAngle}deg);"
      >
        <line class="hand" x1="100" y1="100" x2="100" y2="24" />
      </g>
      <circle class="pivot" cx="100" cy="100" r="4" />
      <circle class="stop" class:lit={dial.bpm <= 20} cx={STOP_LOW.x} cy={STOP_LOW.y} r="4" />
      <circle class="stop" class:lit={dial.bpm >= 300} cx={STOP_HIGH.x} cy={STOP_HIGH.y} r="4" />
    </svg>
    <div class="bpm-inner">
      <div class="bpm-value">{dispBpm}</div>
      <div class="bpm-label">BPM</div>
      <div class="bpm-italian">{italianMark(dial.bpm)}</div>
    </div>
  </div>
  <div class="bpm-adjust">
    <button onclick={onMinus5}>−5</button>
    <button onclick={onMinus1}>−</button>
    <span class="bpm-current">{dial.bpm}</span>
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
    position: absolute; inset: 0; width: 100%; height: 100%;
  }
  .needle-g {
    transform-origin: 100px 100px; transform-box: view-box;
    will-change: transform;
  }
  .hand {
    stroke: var(--brass); stroke-width: 3; stroke-linecap: round;
  }
  .pivot {
    fill: var(--accent);
  }
  .stop {
    fill: var(--border-hi);
    transition: fill 0.15s, filter 0.15s;
  }
  .stop.lit {
    fill: var(--brass);
    filter: drop-shadow(0 0 4px color-mix(in srgb, var(--brass) 70%, transparent));
  }
  .bpm-inner {
    position: absolute; inset: 0;
    display: flex; flex-direction: column; align-items: center; justify-content: center;
    z-index: 1; pointer-events: none;
  }
  .bpm-value {
    font-family: Georgia, 'Times New Roman', serif;
    font-size: 3.2rem; font-weight: 700; line-height: 1;
    color: var(--text); font-variant-numeric: tabular-nums;
  }
  .bpm-label {
    font-size: 0.62rem; color: var(--brass-dim); text-transform: uppercase; letter-spacing: 0.28em;
    margin-top: 0.25rem;
  }
  .bpm-italian {
    position: absolute; bottom: 4px; left: 0; right: 0; text-align: center;
    font-family: Georgia, 'Times New Roman', serif;
    font-size: 0.9rem; color: var(--accent); font-style: italic;
  }
  .bpm-adjust {
    position: relative; z-index: 1;
    display: flex; gap: 0.75rem; align-items: center; margin-top: 0.25rem;
  }
  .bpm-adjust button {
    background: none; border: 1px solid var(--border); color: var(--muted);
    font-family: Georgia, 'Times New Roman', serif;
    font-size: 1.1rem; cursor: pointer; width: 44px; height: 44px;
    border-radius: 8px; display: flex; align-items: center; justify-content: center;
    transition: background 0.15s, color 0.15s, border-color 0.15s;
  }
  .bpm-adjust button:hover { background: var(--panel-2); color: var(--text); border-color: var(--border-hi); }
  .bpm-adjust button:active { background: var(--panel-3); }
  .bpm-adjust .bpm-current {
    font-family: Georgia, 'Times New Roman', serif;
    font-size: 1.1rem; font-weight: 600; min-width: 3rem; text-align: center;
    color: var(--text);
  }
</style>
