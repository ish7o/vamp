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
  import { clampBpm } from './domain/bpm.ts'
  import { decodeFromUrl, encodeToUrl } from './storage/url.ts'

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

  // restore from URL on mount
  onMount(() => {
    document.addEventListener('visibilitychange', handleVisibility)
    const saved = decodeFromUrl(location.search)
    if (saved) {
      appState.bpm = saved.bpm
      appState.grid = saved.grid.length > 0 ? saved.grid : createGrid(4)
      const divIdx = NOTE_DIVISIONS.findIndex(d => d.label === saved.div)
      if (divIdx >= 0) appState.noteDivision = divIdx as NoteIndex
    }
  })

  // sync URL on state change (debounced — replaceState is expensive on mobile
  // and would run per-BPM-change during a drag otherwise)
  let urlTimer: ReturnType<typeof setTimeout> | undefined
  $effect(() => {
    const url = encodeToUrl({
      bpm: appState.bpm,
      div: NOTE_DIVISIONS[appState.noteDivision].label,
      grid: appState.grid,
    })
    clearTimeout(urlTimer)
    urlTimer = setTimeout(() => history.replaceState(null, '', url), 150)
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
  <!-- barely-visible mechanical metronome silhouette, purely a texture -->
  <div class="metronome-bg" aria-hidden="true">
    <svg viewBox="0 0 240 320" fill="none" stroke="var(--brass)">
      <path d="M120 42 L42 300 H198 Z" stroke-width="2" />
      <path d="M120 42 V258" stroke-width="1.5" />
      <circle cx="120" cy="272" r="11" stroke-width="2" />
      <path d="M120 74 H136 M120 106 H148 M120 138 H148 M120 170 H136" stroke-width="1.5" />
      <line x1="112" y1="286" x2="128" y2="286" stroke-width="2" />
    </svg>
  </div>

  <BpmAdjust
    onMinus5={() => changeBpm(-5)}
    onMinus1={() => changeBpm(-1)}
    onPlus1={() => changeBpm(1)}
    onPlus5={() => changeBpm(5)}
  />

  <PlayControls
    running={appState.running}
    onPlay={togglePlay}
    onTap={tapTempo}
  />

  <BpmDisplay
    dial={appState}
    onWheel={onBpmWheel}
    onDragDelta={(delta) => changeBpm(delta)}
    onSetBpm={setBpm}
  />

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
    gap: 1.5rem;
    padding: 1rem 1rem 2rem;
  }
  .metronome-bg {
    position: fixed; inset: 0; z-index: 0;
    display: flex; align-items: center; justify-content: center;
    pointer-events: none; opacity: 0.045;
  }
  .metronome-bg svg {
    width: 260px; height: 340px;
    transform: translateY(8vh);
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
