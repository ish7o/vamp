<script lang="ts">
  import TempoSide from './TempoSide.svelte'
  import { useCtrl } from './ctrl.ts'

  const ctrl = useCtrl()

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

  // While playing, one line per thing: where we are, the ramp, the auto stop (in the run colour).
  const status = $derived(ctrl.view.status)
  const lines = $derived.by(() => {
    const out: { key: string; text: string }[] = []
    if (ctrl.ui.countingIn) out.push({ key: 'where', text: 'Count-in' })
    else if (status.barNumber !== null) out.push({ key: 'where', text: `Bar ${status.barNumber}` })
    if (status.ramp) out.push({ key: 'ramp', text: status.ramp })
    if (status.remaining) out.push({ key: 'stop', text: status.remaining })
    return out
  })
  const pct = (x: number) => `${(x * 100).toFixed(2)}%`
</script>

<section class="tempo tone-time" aria-label="Tempo">
  <TempoSide side="down" />
  <div
    class="readout"
    class:scrubbing
    data-tour="bpm"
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
      {#each lines as l (l.key)}<span class="status {l.key}">{l.text}</span>{/each}
    </div>
    {#if status.rampProgress !== null || status.stopLeft !== null}
      <!-- the same as the lines above, drawn: the ramp fills towards its target, the auto stop empties -->
      <div class="progress" aria-hidden="true">
        {#if status.rampProgress !== null}<span class="track"><i style:width={pct(status.rampProgress)}></i></span>{/if}
        {#if status.stopLeft !== null}<span class="track stop"><i style:width={pct(status.stopLeft)}></i></span>{/if}
      </div>
    {/if}
  </div>
  <TempoSide side="up" />
</section>

<style>
  .tempo { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; gap: 6px; }
  .readout {
    min-height: 76px;
    display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px;
    border: 2px solid var(--text); background: var(--surface);
    cursor: ns-resize; touch-action: none; overflow: hidden;
  }
  .readout.scrubbing { border-color: var(--signal); }
  .digitsrow { display: flex; align-items: center; justify-content: center; gap: 8px; }
  .arrows { font-size: 0.55rem; line-height: 1; color: var(--tone-text, var(--muted)); text-align: center; }
  .digits, .digits-input {
    font-size: clamp(2.2rem, min(8vh, 15vw), 4.2rem); font-weight: 900; line-height: 0.95;
    letter-spacing: -0.04em; font-variant-numeric: tabular-nums;
  }
  .digits-input {
    width: 3.4ch; text-align: center; background: transparent; border: 0; outline: 0;
    border-bottom: 3px solid var(--signal); color: var(--text); user-select: text;
  }
  .sub { display: flex; flex-direction: column; align-items: center; gap: 2px; min-height: 1em; padding: 0 8px; }
  .word { font-size: 0.7rem; font-weight: 800; letter-spacing: 0.16em; text-transform: uppercase; color: var(--tone-text, var(--dim)); }
  .status { font-size: 0.7rem; font-weight: 800; line-height: 1.2; color: var(--signal); font-variant-numeric: tabular-nums; white-space: nowrap; }
  .status.stop { color: var(--run); }
  .readout { position: relative; }
  .progress { position: absolute; left: 0; right: 0; bottom: 0; display: flex; flex-direction: column; gap: 2px; pointer-events: none; }
  .track { display: block; height: 4px; background: var(--line); }
  .track.stop { height: 3px; }
  .track i { display: block; height: 100%; background: var(--time); transition: width 200ms ease; }
  .track.stop i { background: var(--run); }
  @media (prefers-reduced-motion: reduce) { .track i { transition: none; } }
</style>
