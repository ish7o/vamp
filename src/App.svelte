<script lang="ts">
  import { onMount } from 'svelte'
  import { fade } from 'svelte/transition'
  import TempoSteps from './lib/TempoSteps.svelte'
  import PlayControls from './lib/PlayControls.svelte'
  import BeatGrid from './lib/BeatGrid.svelte'
  import SubdivisionSelector from './lib/SubdivisionSelector.svelte'
  import SettingsDrawer from './lib/SettingsDrawer.svelte'
  import { MetronomeClock } from './audio/clock.ts'
  import type { AppState, DurationConfig } from './domain/state.ts'
  import { DEFAULT_STATE } from './domain/state.ts'
  import type { MutePattern } from './domain/mutePattern.ts'
  import type { TempoRamp } from './domain/tempoRamp.ts'
  import {
    appendBlock,
    cycleCell,
    createGrid,
    prependBlock,
    removeFirstBlock,
    removeLastBlock,
  } from './domain/beatGrid.ts'
  import { MAX_BLOCKS, MIN_BLOCKS, NOTE_DIVISIONS, type NoteIndex } from './domain/constants.ts'
  import { clampBpm, italianMark } from './domain/bpm.ts'
  import { decodeFromUrl, encodeToUrl } from './storage/url.ts'
  import {
    extractUserSettings,
    resolveInitialSettings,
    saveLastQuery,
    saveSettings,
  } from './storage/persistence.ts'

  let appState: AppState = $state(DEFAULT_STATE)
  let drawerOpen = $state(false)
  let currentBeat = $state(-1)

  let ctx: AudioContext | null = null
  const clock = new MetronomeClock()

  let audioSessionSet = false

  // Pending drafts for the Apply-workflow settings (ramp / mute / duration).
  // Edits land here; they only reach the live config on Apply.
  let pendingRamp: TempoRamp = $state({ ...DEFAULT_STATE.ramp })
  let pendingMute: MutePattern = $state({ ...DEFAULT_STATE.mute })
  let pendingDuration: DurationConfig = $state({ ...DEFAULT_STATE.duration })
  let justApplied = $state(false)
  let appliedFlashTimer: ReturnType<typeof setTimeout> | undefined

  function applyPendingSettings() {
    clock.stop()
    appState.ramp = { ...pendingRamp }
    appState.mute = { ...pendingMute }
    appState.duration = { ...pendingDuration }
    clearTimeout(appliedFlashTimer)
    justApplied = true
    appliedFlashTimer = setTimeout(() => {
      justApplied = false
    }, 1500)
  }

  function revertPendingSettings() {
    pendingRamp = { ...appState.ramp }
    pendingMute = { ...appState.mute }
    pendingDuration = { ...appState.duration }
  }

  /** iOS: declare this page as media playback, not ringer. */
  function setPlaybackAudioSession() {
    if ('audioSession' in navigator) {
      try {
        (navigator as any).audioSession.type = 'playback'
      } catch (_) {}
    }
  }

  /** Ensure AudioContext is created, unlocked, and running.
   *  Returns a promise that resolves when the context is ready.
   *  Must be called inside a user gesture handler. */
  async function ensureAudio(): Promise<void> {
    if (!audioSessionSet) {
      setPlaybackAudioSession()
      audioSessionSet = true
    }

    if (ctx) {
      if (ctx.state === 'running') return
      await ctx.resume()
      return
    }
    try {
      const AC = window.AudioContext || (window as any).webkitAudioContext
      if (!AC) return
      ctx = new AC()

      // iOS unlock: play a silent buffer synchronously in the same gesture.
      // resume() alone is not sufficient on iOS WebKit.
      const buf = ctx.createBuffer(1, 1, ctx.sampleRate)
      const src = ctx.createBufferSource()
      src.buffer = buf
      src.connect(ctx.destination)
      src.start(0)

      clock.ensure(ctx)

      await ctx.resume()
    } catch (_) {}
  }

  function syncClock() {
    clock.setBpm(appState.bpm)
    clock.setGrid(appState.grid)
    clock.setSound(appState.sound)
    clock.setVolume(appState.volume)
    clock.setPerBeat(NOTE_DIVISIONS[appState.noteDivision].perBeat)
    clock.setRamp(appState.ramp)
    clock.setMute(appState.mute)
    clock.setDuration(appState.duration)
  }

  clock.callbacks.onBeat = (index: number) => {
    currentBeat = index
  }

  clock.callbacks.onBar = (barIndex: number) => {
    appState.barIndex = barIndex
    appState.elapsedBars = barIndex
    syncClock()
  }

  clock.callbacks.onBpmChange = (bpm: number) => {
    appState.bpm = bpm
  }

  clock.callbacks.onStop = () => {
    appState.running = false
    currentBeat = -1
  }

  async function togglePlay() {
    await ensureAudio()
    if (appState.running) {
      clock.stop()
    } else {
      syncClock()
      clock.start()
      appState.elapsedSec = 0
      appState.elapsedBars = 0
      appState.running = true
    }
  }

  let tapTimes: number[] = []
  const TAP_WINDOW = 2000 // reset if gap > 2s

  function tapTempo() {
    const now = performance.now()
    // reset if too long since last tap
    if (tapTimes.length > 0 && now - tapTimes[tapTimes.length - 1] > TAP_WINDOW) {
      tapTimes = []
    }
    tapTimes.push(now)
    if (tapTimes.length >= 2) {
      const intervals: number[] = []
      for (let i = 1; i < tapTimes.length; i++) {
        intervals.push(tapTimes[i] - tapTimes[i - 1])
      }
      const avg = intervals.reduce((a, b) => a + b, 0) / intervals.length
      const bpm = Math.round(60000 / avg)
      if (bpm >= 20 && bpm <= 300) {
        appState.bpm = bpm
        if (appState.running) clock.setBpm(bpm)
      }
    }
  }

  function changeBpm(delta: number) {
    appState.bpm = clampBpm(appState.bpm + delta)
    if (appState.running) clock.setBpm(appState.bpm)
  }

  function setBpm(value: number) {
    appState.bpm = clampBpm(value)
    if (appState.running) clock.setBpm(appState.bpm)
  }

  function halveBpm() {
    setBpm(Math.round(appState.bpm / 2))
  }
  function doubleBpm() {
    setBpm(appState.bpm * 2)
  }

  let bpmEditing = $state(false)
  let bpmDraft = $state('')
  let bpmInputEl: HTMLInputElement | undefined = $state()
  let scrubContainerEl: HTMLDivElement | undefined = $state()
  function startBpmEdit() {
    bpmEditing = true
    bpmDraft = String(appState.bpm)
    queueMicrotask(() => {
      bpmInputEl?.focus()
      bpmInputEl?.select()
    })
  }
  function commitBpmEdit() {
    if (!bpmEditing) return
    bpmEditing = false
    const n = parseInt(bpmDraft, 10)
    if (!Number.isNaN(n)) setBpm(n)
  }
  function cancelBpmEdit() {
    bpmEditing = false
  }

  // The BPM number is the scrub surface. A light tap edits; a swipe changes BPM.
  let scrubbing = $state(false)
  const STEP_PX = 10
  const TAP_SLOP = 8 // px of movement before a press counts as a drag
  const FLICK_THRESHOLD = 0.4
  let dragActive = false
  let lastY = 0
  let distAccum = 0
  let pendingScrub = 0
  let rafId: number | null = null
  let vel = 0
  let lastMoveTime = 0

  function flushScrub() {
    if (pendingScrub !== 0) {
      changeBpm(pendingScrub)
      pendingScrub = 0
    }
    rafId = null
  }

  function scrubMomentum(startVel: number) {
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
        changeBpm(pendingScrub)
        pendingScrub = 0
      }
      if (Math.abs(dist) >= STEP_PX || Math.abs(v) >= FLICK_THRESHOLD * 0.1) {
        requestAnimationFrame(step)
      }
    }
    requestAnimationFrame(step)
  }

  function scrubDown(e: PointerEvent) {
    if (e.pointerType === 'mouse' && e.button !== 0) return
    bpmInputEl?.blur() // commit a pending typed value before scrubbing
    scrubContainerEl?.setPointerCapture(e.pointerId)
    scrubbing = true
    dragActive = false
    distAccum = 0
    pendingScrub = 0
    vel = 0
    lastY = e.clientY
    lastMoveTime = performance.now()
  }

  function scrubMove(e: PointerEvent) {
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
    if (rafId === null) rafId = requestAnimationFrame(flushScrub)
  }

  function scrubUp() {
    if (!scrubbing) return
    const wasDrag = dragActive
    scrubbing = false
    if (rafId !== null) {
      cancelAnimationFrame(rafId)
      rafId = null
      flushScrub()
    }
    if (wasDrag) {
      if (Math.abs(vel) > FLICK_THRESHOLD) scrubMomentum(vel * 0.6)
    } else {
      startBpmEdit() // clean tap → focus + select for typing
    }
  }

function onBpmWheel(event: WheelEvent) {
    const magnitude = Math.abs(event.deltaY) > 40 ? 5 : 1
    const delta = event.deltaY > 0 ? -magnitude : magnitude
    changeBpm(delta)
  }

  function cycleBeat(index: number) {
    ensureAudio()
    appState.grid = cycleCell(appState.grid, index)
  }

  function handlePrepend() {
    if (appState.grid.length < MAX_BLOCKS) appState.grid = prependBlock(appState.grid)
  }
  function handleAppend() {
    if (appState.grid.length < MAX_BLOCKS) appState.grid = appendBlock(appState.grid)
  }
  function handleRemoveFirst() {
    if (appState.grid.length > MIN_BLOCKS) appState.grid = removeFirstBlock(appState.grid)
  }
  function handleRemoveLast() {
    if (appState.grid.length > MIN_BLOCKS) appState.grid = removeLastBlock(appState.grid)
  }

  function onNoteDivisionChange(idx: NoteIndex) {
    appState.noteDivision = idx
  }

  function toggleDrawer() {
    drawerOpen = !drawerOpen
  }

  function closeDrawer() {
    drawerOpen = false
  }

  // handle phone audio context suspend/resume
  function handleVisibility() {
    if (!document.hidden) clock.resume()
  }

  // restore settings on mount using URL / localStorage precedence
  onMount(() => {
    document.addEventListener('visibilitychange', handleVisibility)
    const initial = resolveInitialSettings(location.search)
    appState.bpm = initial.bpm
    appState.noteDivision = initial.noteDivision
    appState.grid = initial.grid.length > 0 ? initial.grid : createGrid(4)
    appState.sound = initial.sound
    appState.volume = initial.volume
    appState.ramp = initial.ramp
    appState.mute = initial.mute
    appState.duration = initial.duration
    pendingRamp = { ...initial.ramp }
    pendingMute = { ...initial.mute }
    pendingDuration = { ...initial.duration }
  })

  // sync settings to localStorage and URL on state change (debounced — replaceState is expensive on mobile
  // and would run per-BPM-change during a drag otherwise)
  let syncTimer: ReturnType<typeof setTimeout> | undefined
  $effect(() => {
    const url = encodeToUrl({
      bpm: appState.bpm,
      div: NOTE_DIVISIONS[appState.noteDivision].label,
      grid: appState.grid,
    })

    clearTimeout(syncTimer)
    syncTimer = setTimeout(() => {
      saveSettings(extractUserSettings(appState))
      saveLastQuery(url)
      history.replaceState(null, '', url)
    }, 150)
  })

  // live stopwatch. The elapsed timer is driven by requestAnimationFrame from a
  // wall-clock start time, so it ticks smoothly instead of stuttering on a coarse
  // poll of the beat-quantized clock value.
  $effect(() => {
    appState.elapsedBars = clock.elapsedBars
    if (!appState.running) return

    const start = performance.now() - appState.elapsedSec * 1000
    let raf = 0
    const frame = () => {
      appState.elapsedBars = clock.elapsedBars
      appState.elapsedSec = (performance.now() - start) / 1000
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  })
</script>

<div class="app">
  <section class="top-section">
    <div class="play-wrap">
      <TempoSteps
        steps={[
          { label: '−1', cb: () => changeBpm(-1) },
          { label: '−5', cb: () => changeBpm(-5), coarse: true },
          { label: '/2', cb: halveBpm, coarse: true },
        ]}
      />
      <PlayControls running={appState.running} onPlay={togglePlay} />
      <TempoSteps
        steps={[
          { label: '+1', cb: () => changeBpm(1) },
          { label: '+5', cb: () => changeBpm(5), coarse: true },
          { label: '*2', cb: doubleBpm, coarse: true },
        ]}
      />
    </div>
    <div
      class="bpm-number"
      class:scrubbing
      bind:this={scrubContainerEl}
      role="group"
      aria-label="BPM display: tap to type, swipe to change"
      title="Tap to type · swipe to change"
      onwheel={onBpmWheel}
      onpointerdown={scrubDown}
      onpointermove={scrubMove}
      onpointerup={scrubUp}
      onpointercancel={scrubUp}
    >
      <div class="bpm-italian">{italianMark(appState.bpm)}</div>
      <div class="bpm-row">
        <span class="scrub-arrow up" aria-hidden="true">▲</span>
        <input
          class="bpm-value"
          bind:this={bpmInputEl}
          readonly={!bpmEditing}
          value={bpmEditing ? bpmDraft : appState.bpm}
          oninput={(e) => bpmDraft = e.currentTarget.value}
          onfocus={startBpmEdit}
          onkeydown={(e) => {
            if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur() }
            else if (e.key === 'Escape') { cancelBpmEdit(); e.currentTarget.blur() }
          }}
          onblur={commitBpmEdit}
          aria-label="BPM value"
        />
        <span class="scrub-arrow down" aria-hidden="true">▼</span>
      </div>
    </div>
  </section>

  <section class="bottom-section">
    <div class="controls-row">
      <button type="button" class="tap-tempo" onclick={tapTempo}>Tap</button>
    </div>

    <SubdivisionSelector
      noteDivision={appState.noteDivision}
      onNoteDivisionChange={onNoteDivisionChange}
    />

    <BeatGrid
      grid={appState.grid}
      currentBeat={currentBeat}
      onCycle={cycleBeat}
      onPrepend={handlePrepend}
      onAppend={handleAppend}
      onRemoveFirst={handleRemoveFirst}
      onRemoveLast={handleRemoveLast}
    />
  </section>

  <div class="drawer-toggle">
    <button onclick={toggleDrawer} class:open={drawerOpen}>
      {drawerOpen ? 'Less settings' : 'More settings'}
    </button>
  </div>

  {#if drawerOpen}
    <button type="button" class="drawer-overlay" aria-label="Close settings" onclick={closeDrawer} transition:fade={{ duration: 180 }}></button>
    <SettingsDrawer
      state={appState}
      ramp={pendingRamp}
      mute={pendingMute}
      duration={pendingDuration}
      appliedRamp={appState.ramp}
      appliedMute={appState.mute}
      appliedDuration={appState.duration}
      onApply={applyPendingSettings}
      onRevert={revertPendingSettings}
      justApplied={justApplied}
      onClose={closeDrawer}
    />
  {/if}
</div>

<svelte:window onkeydown={(e) => { if (e.key === 'Escape') closeDrawer() }} />

<style>
  .app {
    position: relative;
    max-width: 480px;
    width: 100%;
    margin: auto;           /* centers when short, scrolls when tall */
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--app-gap, 2.5rem);
    padding: max(0.75rem, env(safe-area-inset-top)) 1rem max(0.75rem, env(safe-area-inset-bottom));
  }
  .play-wrap {
    display: flex;
    align-items: center;
    gap: 1.25rem;
  }
  .top-section {
    flex: 1;
    display: flex; flex-direction: column; align-items: center; justify-content: center;
    gap: var(--inner-gap, 1.75rem);
    width: 100%;
    min-height: 0;
  }
  .bpm-number {
    display: flex; flex-direction: column; align-items: center;
    gap: 0.35rem;
    text-align: center;
    cursor: ns-resize;
    touch-action: none;
    user-select: none; -webkit-user-select: none;
    padding: 0.5rem 1rem;
    border-radius: 14px;
  }
  .bpm-number .bpm-italian {
    font-family: Georgia, 'Times New Roman', serif;
    font-size: 0.95rem; color: var(--accent);
    font-style: italic;
  }
  .bpm-row {
    display: flex; align-items: center; gap: 0.6rem;
  }
  .scrub-arrow {
    font-size: 0.7rem; line-height: 1;
    color: var(--brass-dim);
    opacity: 0.45;
    pointer-events: none;
    transition: opacity 0.15s, transform 0.15s;
  }
  .bpm-number:hover .scrub-arrow,
  .bpm-number.scrubbing .scrub-arrow {
    opacity: 0.9;
  }
  .bpm-number.scrubbing .scrub-arrow.up { transform: translateY(-2px); }
  .bpm-number.scrubbing .scrub-arrow.down { transform: translateY(2px); }
  .bpm-number .bpm-value {
    width: 4.2ch; text-align: center;
    background: none; border: none; outline: none;
    font-family: Georgia, 'Times New Roman', serif;
    font-size: var(--bpm-font, 4rem); font-weight: 700; line-height: 1;
    color: var(--text); font-variant-numeric: tabular-nums;
    padding: 0; cursor: ns-resize;
  }
  .bpm-number .bpm-value:hover {
    text-decoration: underline dotted;
    text-decoration-color: var(--dim);
    text-underline-offset: 4px;
  }
  .bottom-section {
    width: 100%;
    display: flex; flex-direction: column; align-items: center;
    gap: 0.75rem;
    padding-top: 0;
  }
  .controls-row {
    display: flex; align-items: center; gap: 0.75rem;
    width: 100%; justify-content: center;
  }
  .tap-tempo {
    background: none; border: 1px dashed var(--border); color: var(--muted);
    font-family: Georgia, 'Times New Roman', serif;
    font-size: 0.85rem; cursor: pointer; height: 44px; padding: 0 0.8rem;
    border-radius: 8px; transition: all 0.15s;
    -webkit-user-select: none; user-select: none; touch-action: manipulation;
    -webkit-touch-callout: none;
  }
  .tap-tempo:hover { color: var(--text); border-color: var(--border-hi); }
  .drawer-overlay {
    position: fixed; inset: 0; z-index: 50;
    background: color-mix(in srgb, var(--bg) 60%, transparent);
    border: none; padding: 0; cursor: pointer;
  }
  .drawer-toggle {
    position: relative; z-index: 1;
    display: flex; justify-content: center;
  }
  .drawer-toggle button {
    background: none; border: 1px solid var(--border); color: var(--muted);
    padding: 0.5rem 1.5rem; border-radius: 999px; font-size: 0.8rem;
    font-family: inherit; cursor: pointer; transition: all 0.15s;
    -webkit-user-select: none; user-select: none; touch-action: manipulation;
    -webkit-touch-callout: none;
  }
  .drawer-toggle button:hover { border-color: var(--border-hi); color: var(--brass); }
  .drawer-toggle button.open { color: var(--accent); border-color: var(--accent); }
</style>
