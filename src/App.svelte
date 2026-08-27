<script lang="ts">
  import { onMount } from 'svelte'
  import { fade } from 'svelte/transition'
  import BpmDisplay from './lib/BpmDisplay.svelte'
  import BpmAdjust from './lib/BpmAdjust.svelte'
  import PlayControls from './lib/PlayControls.svelte'
  import BeatGrid from './lib/BeatGrid.svelte'
  import SubdivisionSelector from './lib/SubdivisionSelector.svelte'
  import SettingsDrawer from './lib/SettingsDrawer.svelte'
  import { MetronomeClock, type ClockStats } from './audio/clock.ts'
  import type { AppState } from './domain/state.ts'
  import { DEFAULT_STATE } from './domain/state.ts'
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

  let clickStats: ClockStats | null = $state(null)
  let audioSessionSet = false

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

  let bpmEditing = $state(false)
  let bpmDraft = $state('')
  let bpmInputEl: HTMLInputElement | undefined = $state()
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

  // live stopwatch + stats. The elapsed timer is driven by requestAnimationFrame
  // from a wall-clock start time, so it ticks smoothly instead of stuttering on
  // a coarse poll of the beat-quantized clock value.
  $effect(() => {
    const readStats = () => {
      const s = clock.getStats()
      if (!s) return
      appState.elapsedBars = s.elapsedBars
      clickStats = s
    }
    readStats()
    if (!appState.running) return

    const start = performance.now() - appState.elapsedSec * 1000
    let raf = 0
    const frame = () => {
      readStats()
      appState.elapsedSec = (performance.now() - start) / 1000
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  })
</script>

<div class="app">
  <section class="top-section">
    <PlayControls running={appState.running} onPlay={togglePlay} />
    <div class="bpm-number">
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
      <div class="bpm-italian">{italianMark(appState.bpm)}</div>
    </div>
  </section>

  <section class="mid-section">
    <BpmDisplay
      dial={appState}
      onWheel={onBpmWheel}
      onDragDelta={(delta) => changeBpm(delta)}
    />
  </section>

  <section class="bottom-section">
    <div class="controls-row">
      <BpmAdjust
        onMinus5={() => changeBpm(-5)}
        onMinus1={() => changeBpm(-1)}
        onTap={tapTempo}
        onPlus1={() => changeBpm(1)}
        onPlus5={() => changeBpm(5)}
      />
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
    <SettingsDrawer state={appState} stats={clickStats} onClose={closeDrawer} />
  {/if}
</div>

<svelte:window onkeydown={(e) => { if (e.key === 'Escape') closeDrawer() }} />

<style>
  .app {
    position: relative;
    max-width: 480px;
    width: 100%;
    margin: 0 auto;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 2.75rem;
    padding: 2rem 1rem;
  }
  .top-section {
    display: flex; flex-direction: column; align-items: center; gap: 1.75rem;
    width: 100%;
  }
  .bpm-number {
    text-align: center;
  }
  .bpm-number .bpm-value {
    width: 4.2ch; text-align: center;
    background: none; border: none; outline: none;
    font-family: Georgia, 'Times New Roman', serif;
    font-size: 3.5rem; font-weight: 700; line-height: 1;
    color: var(--text); font-variant-numeric: tabular-nums;
    padding: 0; cursor: text;
  }
  .bpm-number .bpm-value:hover {
    text-decoration: underline dotted;
    text-decoration-color: var(--dim);
    text-underline-offset: 4px;
  }
  .bpm-number .bpm-italian {
    font-family: Georgia, 'Times New Roman', serif;
    font-size: 0.85rem; color: var(--accent);
    font-style: italic;
  }
  .bottom-section {
    width: 100%;
    display: flex; flex-direction: column; align-items: center;
    gap: 1.75rem;
    border-top: 1px solid var(--border);
    padding-top: 2.25rem;
  }
  .controls-row {
    display: flex; align-items: center; gap: 0.75rem;
    width: 100%; justify-content: center;
  }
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
  }
  .drawer-toggle button:hover { border-color: var(--border-hi); color: var(--brass); }
  .drawer-toggle button.open { color: var(--accent); border-color: var(--accent); }
</style>
