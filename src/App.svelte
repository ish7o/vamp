<script lang="ts">
  import { onMount } from 'svelte'
  import BpmDisplay from './lib/BpmDisplay.svelte'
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
    setPlaybackAudioSession()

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
    ensureAudio()
    appState.bpm = clampBpm(appState.bpm + delta)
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

  // poll click-interval stats and stopwatch stats while running
  // (capture into locals — do not read the reactive `clickStats` inside the
  // effect that writes it, or Svelte treats it as a self-referencing effect)
  $effect(() => {
    const read = () => {
      const s = clock.getStats()
      if (!s) return
      appState.elapsedSec = s.elapsedSec
      appState.elapsedBars = s.elapsedBars
      clickStats = s
    }
    read()
    if (!appState.running) return
    const id = setInterval(read, 100)
    return () => clearInterval(id)
  })
</script>

<div class="app">
  <BpmDisplay
    state={appState}
    {currentBeat}
    onMinus5={() => changeBpm(-5)}
    onMinus1={() => changeBpm(-1)}
    onPlus1={() => changeBpm(1)}
    onPlus5={() => changeBpm(5)}
    onWheel={onBpmWheel}
    onDragDelta={(delta) => changeBpm(delta)}
  />

  <PlayControls
    running={appState.running}
    onPlay={togglePlay}
    onTap={tapTempo}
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
    <SettingsDrawer state={appState} stats={clickStats} />
  {/if}
</div>

<style>
  .app {
    max-width: 480px;
    width: 100%;
    margin: 0 auto;
    display: flex;
    flex-direction: column;
    gap: 1.5rem;
    padding: 1rem 1rem 2rem;
  }
  .drawer-toggle {
    display: flex; justify-content: center;
  }
  .drawer-toggle button {
    background: none; border: 1px solid #2a2a2a; color: #555;
    padding: 0.5rem 1.5rem; border-radius: 999px; font-size: 0.8rem;
    cursor: pointer; transition: all 0.15s;
  }
  .drawer-toggle button:hover { border-color: #444; color: #888; }
  .drawer-toggle button.open { color: #f04e4e; border-color: #f04e4e; }
</style>
