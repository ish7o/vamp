<script lang="ts">
  import { useCtrl } from './ctrl.ts'
  import { holdRepeat } from './holdRepeat.ts'
  import type { CountIn } from '../domain/state.ts'

  const ctrl = useCtrl()

  const NEXT: Record<CountIn, CountIn> = { 0: 1, 1: 2, 2: 0 }
  const LABEL: Record<CountIn, string> = { 0: 'Off', 1: '1 bar', 2: '2 bars' }

  // BPM readout: tap to type, drag to scrub (ported unchanged from the original terminal)
  let editing = $state(false)
  let draftText = $state('')
  let inputEl: HTMLInputElement | undefined = $state()
  let readoutEl: HTMLDivElement | undefined = $state()
  let scrubbing = $state(false)

  const STEP_PX = 10
  const TAP_SLOP = 8
  const FLICK_THRESHOLD = 0.4
  let dragActive = false
  let lastY = 0
  let distAccum = 0
  let pendingScrub = 0
  let rafId: number | null = null
  let vel = 0
  let lastMoveTime = 0

  function startEdit() {
    editing = true
    draftText = String(ctrl.state.bpm)
    queueMicrotask(() => {
      inputEl?.focus()
      inputEl?.select()
    })
  }

  function commitEdit() {
    if (!editing) return
    editing = false
    const n = parseInt(draftText, 10)
    if (!Number.isNaN(n)) ctrl.act.setBpm(n)
  }

  function cancelEdit() {
    editing = false
  }

  function flush() {
    if (pendingScrub !== 0) {
      ctrl.act.nudge(pendingScrub)
      pendingScrub = 0
    }
    rafId = null
  }

  function momentum(startVel: number) {
    let dist = 0
    let v = startVel
    let prev = performance.now()
    function step(now: number) {
      const dt = Math.min(now - prev, 60)
      prev = now
      dist += v * dt
      v *= Math.pow(0.9, dt / 12)
      while (dist >= STEP_PX) { dist -= STEP_PX; pendingScrub++ }
      while (dist <= -STEP_PX) { dist += STEP_PX; pendingScrub-- }
      if (pendingScrub !== 0) {
        ctrl.act.nudge(pendingScrub)
        pendingScrub = 0
      }
      if (Math.abs(dist) >= STEP_PX || Math.abs(v) >= FLICK_THRESHOLD * 0.1) requestAnimationFrame(step)
    }
    requestAnimationFrame(step)
  }

  function down(e: PointerEvent) {
    if (e.pointerType === 'mouse' && e.button !== 0) return
    if (editing) return
    inputEl?.blur()
    readoutEl?.setPointerCapture(e.pointerId)
    scrubbing = true
    dragActive = false
    distAccum = 0
    pendingScrub = 0
    vel = 0
    lastY = e.clientY
    lastMoveTime = performance.now()
  }

  function move(e: PointerEvent) {
    if (!scrubbing) return
    const dy = lastY - e.clientY
    lastY = e.clientY
    if (Math.abs(distAccum) + Math.abs(dy) < TAP_SLOP && !dragActive) {
      distAccum += dy
      return
    }
    if (!dragActive) {
      dragActive = true
      distAccum = 0
    }
    const now = performance.now()
    const dt = now - lastMoveTime
    if (dt > 0) {
      vel = dy / dt
      lastMoveTime = now
    }
    distAccum += dy
    while (distAccum >= STEP_PX) { distAccum -= STEP_PX; pendingScrub++ }
    while (distAccum <= -STEP_PX) { distAccum += STEP_PX; pendingScrub-- }
    if (rafId === null) rafId = requestAnimationFrame(flush)
  }

  function up() {
    if (!scrubbing) return
    const wasDrag = dragActive
    scrubbing = false
    if (rafId !== null) {
      cancelAnimationFrame(rafId)
      rafId = null
      flush()
    }
    if (wasDrag) {
      if (Math.abs(vel) > FLICK_THRESHOLD) momentum(vel * 0.6)
    } else {
      startEdit()
    }
  }

  function wheel(e: WheelEvent) {
    const magnitude = Math.abs(e.deltaY) > 40 ? 5 : 1
    ctrl.act.nudge(e.deltaY > 0 ? -magnitude : magnitude)
  }

  function key(e: KeyboardEvent) {
    if (editing) return
    if (e.key === 'Enter') { e.preventDefault(); startEdit() }
    else if (e.key === 'ArrowUp') { e.preventDefault(); ctrl.act.nudge(e.shiftKey ? 5 : 1) }
    else if (e.key === 'ArrowDown') { e.preventDefault(); ctrl.act.nudge(e.shiftKey ? -5 : -1) }
  }

  const statusText = $derived.by(() => {
    const s = ctrl.view.status
    const parts: string[] = []
    if (ctrl.ui.countingIn) parts.push('Count-in')
    if (s.barNumber !== null) parts.push(`Bar ${s.barNumber}`)
    if (s.remaining) parts.push(s.remaining)
    if (s.ramp) parts.push(s.ramp)
    return parts.join(' · ')
  })
</script>

<section class="tempo" aria-label="Tempo">
  <div
    class="readout"
    class:scrubbing
    role="button"
    tabindex="0"
    bind:this={readoutEl}
    aria-label="Tempo {ctrl.state.bpm} beats per minute. Drag up or down to change it, tap to type."
    onpointerdown={down}
    onpointermove={move}
    onpointerup={up}
    onpointercancel={up}
    onwheel={wheel}
    onkeydown={key}
  >
    <div class="digitsrow">
      <span class="arrows" aria-hidden="true">▲<br />▼</span>
      {#if editing}
        <input
          class="digits-input"
          bind:this={inputEl}
          value={draftText}
          inputmode="numeric"
          aria-label="BPM value"
          oninput={(e) => (draftText = e.currentTarget.value)}
          onkeydown={(e) => {
            // keep the key from reaching the readout, which would reopen the editor
            e.stopPropagation()
            if (e.key === 'Enter') { e.preventDefault(); commitEdit() }
            else if (e.key === 'Escape') cancelEdit()
          }}
          onblur={commitEdit}
        />
      {:else}
        <span class="digits" data-bpm>{ctrl.state.bpm}</span>
      {/if}
      <span class="arrows" aria-hidden="true">▲<br />▼</span>
    </div>
    <div class="sub">
      <span class="word">{ctrl.view.italian}</span>
      {#if statusText}<span class="status">{statusText}</span>{/if}
    </div>
  </div>

  <div class="grid">
    <button type="button" class="step" aria-label="Minus 5" use:holdRepeat={() => ctrl.act.nudge(-5)}>−5</button>
    <button type="button" class="step" aria-label="Minus 1" use:holdRepeat={() => ctrl.act.nudge(-1)}>−1</button>
    <button type="button" class="step" aria-label="Plus 1" use:holdRepeat={() => ctrl.act.nudge(1)}>+1</button>
    <button type="button" class="step" aria-label="Plus 5" use:holdRepeat={() => ctrl.act.nudge(5)}>+5</button>
    <button type="button" class="step small" aria-label="Halve the tempo" onclick={ctrl.act.half}>÷2</button>
    <button type="button" class="step small" aria-label="Double the tempo" onclick={ctrl.act.double}>×2</button>
    <button type="button" class="step small tap" aria-label="Tap tempo" onclick={ctrl.act.tap}>
      <small>Tap</small>
      <b>{ctrl.ui.tapBpm ?? '·'}</b>
    </button>
    <button
      type="button"
      class="step small countin"
      class:on={ctrl.state.countIn > 0}
      aria-label="Count-in: {LABEL[ctrl.state.countIn]}. Tap to change."
      onclick={() => ctrl.act.setCountIn(NEXT[ctrl.state.countIn])}
    >
      <small>Count-in</small>
      <b>{LABEL[ctrl.state.countIn]}</b>
    </button>
  </div>
</section>

<style>
  .tempo { display: flex; flex-direction: column; justify-content: center; gap: 6px; flex: 1 1 auto; min-height: 0; }
  .readout {
    flex: 1 1 auto; min-height: 76px; max-height: 120px;
    display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px;
    border: 2px solid var(--text); background: var(--surface);
    cursor: ns-resize; touch-action: none; overflow: hidden;
  }
  .readout.scrubbing { border-color: var(--signal); }
  .digitsrow { display: flex; align-items: center; justify-content: center; gap: 14px; }
  .arrows { font-size: 0.55rem; line-height: 1; color: var(--muted); text-align: center; }
  .digits, .digits-input {
    font-size: clamp(2.4rem, 8vh, 3.6rem); font-weight: 900; line-height: 0.95;
    letter-spacing: -0.04em; font-variant-numeric: tabular-nums;
  }
  .digits-input {
    width: 3.4ch; text-align: center; background: transparent; border: 0; outline: 0;
    border-bottom: 3px solid var(--signal); color: var(--text); user-select: text;
  }
  .sub { display: flex; align-items: baseline; justify-content: center; gap: 10px; min-height: 1em; padding: 0 8px; }
  .word { font-size: 0.7rem; font-weight: 800; letter-spacing: 0.16em; text-transform: uppercase; color: var(--dim); }
  .status { font-size: 0.7rem; font-weight: 800; color: var(--signal); font-variant-numeric: tabular-nums; }

  .grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px; }
  .step {
    min-height: calc(var(--hit) * 1.05);
    border: 1px solid var(--line-hi); background: var(--surface);
    font-size: 1.15rem; font-weight: 900; font-variant-numeric: tabular-nums;
    user-select: none;
  }
  .step:active { background: var(--text); color: var(--bg); }
  .step.small { min-height: var(--hit); font-size: 1rem; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1px; }
  .step small { font-size: 0.55rem; letter-spacing: 0.08em; text-transform: uppercase; color: var(--dim); line-height: 1; }
  .step b { font-size: 0.85rem; font-weight: 900; line-height: 1; }
  .tap { border-color: var(--signal); }
  .tap small { color: var(--signal); }
  .tap:active small { color: var(--signal-ink); }
  .countin.on { background: var(--text); color: var(--bg); }
  .countin.on small { color: var(--bg); }
</style>
