<script lang="ts">
  import { onMount, onDestroy } from 'svelte'
  import { fade } from 'svelte/transition'
  import { italianMark } from '../domain/bpm.ts'

  let {
    dial,
    onMinus5,
    onMinus1,
    onPlus1,
    onPlus5,
    onWheel,
    onDragDelta,
    onSetBpm,
  }: {
    dial: { bpm: number; running: boolean }
    onMinus5: () => void
    onMinus1: () => void
    onPlus1: () => void
    onPlus5: () => void
    onWheel: (event: WheelEvent) => void
    onDragDelta: (delta: number) => void
    onSetBpm: (bpm: number) => void
  } = $props()

  // step buttons: coarse −5/+5 flank the precise −1/+1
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

  // One-time swipe hint. Shows until the user has actually dragged the dial
  // once (persisted), so new users are told — but never twice afterwards.
  // A session-only dismiss happens on any interaction, timeout, or tap.
  let hintShown = $state(false)
  let hintTimer: number | null = null
  let swipedOnce = false
  function persistSwiped() {
    try { localStorage.setItem('cliknoet-has-swiped', '1') } catch { /* ignore */ }
  }
  function hasSwiped() {
    try { return localStorage.getItem('cliknoet-has-swiped') === '1' } catch { return false }
  }
  function hideHint() {
    if (hintTimer !== null) { clearTimeout(hintTimer); hintTimer = null }
    hintShown = false
  }
  /** Swipe deltas flow through here so the first real drag is remembered. */
  function applyDrag(delta: number) {
    if (!swipedOnce && delta !== 0) {
      swipedOnce = true
      persistSwiped()
    }
    onDragDelta(delta)
  }
  onMount(() => {
    if (!hasSwiped()) {
      hintShown = true
      hintTimer = window.setTimeout(() => { hintShown = false }, 5000)
    }
  })
  onDestroy(() => {
    if (hintTimer !== null) clearTimeout(hintTimer)
  })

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

  // editable BPM readout: click the number to type an exact value
  let editing = $state(false)
  let draft = $state('')
  let bpmInput: HTMLInputElement | undefined = $state()
  function startEdit() {
    editing = true
    draft = String(dial.bpm)
    queueMicrotask(() => {
      bpmInput?.focus()
      bpmInput?.select()
    })
  }
  function commitEdit() {
    if (!editing) return
    editing = false
    const n = parseInt(draft, 10)
    if (!Number.isNaN(n)) onSetBpm(n)
  }
  function cancelEdit() {
    editing = false
  }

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
      applyDrag(pendingChange)
      pendingChange = 0
    }
    rafId = null
  }

  function onPointerDown(e: PointerEvent) {
    if (e.pointerType === 'mouse' && e.button !== 0) return
    hideHint()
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
        applyDrag(pendingChange)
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
    onwheel={(e) => { hideHint(); onWheel(e) }}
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
      <input
        class="bpm-value"
        bind:this={bpmInput}
        readonly={!editing}
        value={editing ? draft : dispBpm}
        oninput={(e) => draft = e.currentTarget.value}
        onfocus={startEdit}
        onkeydown={(e) => {
          if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur() }
          else if (e.key === 'Escape') { cancelEdit(); e.currentTarget.blur() }
        }}
        onblur={commitEdit}
        aria-label="BPM value"
      />
      <div class="bpm-label">BPM</div>
      <div class="bpm-italian">{italianMark(dial.bpm)}</div>
    </div>
  </div>
  <div class="bpm-hint-slot">
    {#if hintShown}
      <div
        class="hint-pill"
        role="button"
        tabindex="0"
        aria-label="Swipe up or down to set BPM. Tap to dismiss."
        title="Tap to dismiss"
        onclick={hideHint}
        onkeydown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); hideHint() }
        }}
        transition:fade={{ duration: 300 }}
      >
        <span class="hint-arrows" aria-hidden="true">
          <svg class="up" viewBox="0 0 24 24"><path d="M12 4l8 10H4z" /></svg>
          <svg class="down" viewBox="0 0 24 24"><path d="M12 20l8-10H4z" /></svg>
        </span>
        <span>Swipe up / down to set BPM</span>
      </div>
    {/if}
  </div>
  <div class="bpm-adjust">
    {#each STEPS as s}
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
    pointer-events: auto;
    width: 4.2ch; text-align: center;
    background: none; border: none; outline: none;
    font-family: Georgia, 'Times New Roman', serif;
    font-size: 3.2rem; font-weight: 700; line-height: 1;
    color: var(--text); font-variant-numeric: tabular-nums;
    padding: 0; cursor: text;
  }
  .bpm-value:hover { text-decoration: underline dotted; text-decoration-color: var(--dim); text-underline-offset: 4px; }
  .bpm-value:focus { cursor: text; }
  .bpm-label {
    font-size: 0.62rem; color: var(--brass-dim); text-transform: uppercase; letter-spacing: 0.28em;
    margin-top: 0.25rem;
  }
  .bpm-italian {
    position: absolute; bottom: 4px; left: 0; right: 0; text-align: center;
    font-family: Georgia, 'Times New Roman', serif;
    font-size: 0.9rem; color: var(--accent); font-style: italic;
  }
  .bpm-hint-slot {
    height: 40px; margin-top: 6px;
    display: flex; align-items: center; justify-content: center;
  }
  .hint-pill {
    display: flex; align-items: center; gap: 8px;
    padding: 0.45rem 0.9rem; border-radius: 999px;
    background: var(--panel-2); border: 1px solid var(--border-hi);
    font-size: 0.8rem; color: var(--muted); white-space: nowrap;
    box-shadow: 0 4px 16px rgba(0, 0, 0, 0.4);
    cursor: pointer; user-select: none; -webkit-user-select: none;
    -webkit-tap-highlight-color: transparent;
  }
  .hint-pill:hover { color: var(--brass); border-color: var(--brass-dim); }
  .hint-arrows { display: flex; flex-direction: column; align-items: center; line-height: 0; }
  .hint-arrows svg { width: 12px; height: 12px; fill: var(--brass-dim); }
  .hint-arrows svg.up { animation: bobUp 1.1s ease-in-out infinite; }
  .hint-arrows svg.down { animation: bobDown 1.1s ease-in-out infinite; margin-top: 2px; }
  @keyframes bobUp { 0%, 100% { transform: translateY(1px); } 50% { transform: translateY(-4px); } }
  @keyframes bobDown { 0%, 100% { transform: translateY(-1px); } 50% { transform: translateY(4px); } }
  .bpm-adjust {
    position: relative; z-index: 1;
    display: flex; gap: 0.4rem; align-items: center; margin-top: 0.25rem;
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
</style>
