<script lang="ts">
  import { onMount } from 'svelte'
  import BeatGrid from './lib/BeatGrid.svelte'
  import ClickEditor from './lib/ClickEditor.svelte'
  import MeterEditor from './lib/MeterEditor.svelte'
  import ShareDialog from './lib/ShareDialog.svelte'
  import SongCue from './lib/SongCue.svelte'
  import { MetronomeClock } from './audio/clock.ts'
  import type { AppState, DurationConfig } from './domain/state.ts'
  import { DEFAULT_STATE } from './domain/state.ts'
  import type { MutePattern } from './domain/mutePattern.ts'
  import type { TempoRamp } from './domain/tempoRamp.ts'
  import { isRampBlocked } from './domain/tempoRamp.ts'
  import type { BeatGrid as Grid, BeatScope, ClickMacro, GridMode } from './domain/beatGrid.ts'
  import {
    appendBlock,
    applyClickMacro,
    cloneGrid,
    createGrid,
    cycleCell,
    removeLastBlock,
    setClickCount,
    toggleClick,
  } from './domain/beatGrid.ts'
  import { clampBpm } from './domain/bpm.ts'
  import { SOUNDS, type SoundName } from './domain/sounds.ts'
  import type { MeterPreset, Pulse } from './domain/timeSignatures.ts'
  import { buildGrid, formatTimeSig, presetGrid } from './domain/timeSignatures.ts'
  import type { Album, Library, Song, SongDestination } from './domain/library.ts'
  import {
    addAlbum,
    addSong,
    adjacentSong,
    findSong,
    newId,
    removeAlbum,
    removeSong,
    saveImportedAlbum,
    saveImportedSong,
    songsIn,
    validateLibrary,
  } from './domain/library.ts'
  import { encodeToUrl } from './storage/url.ts'
  import { decodeShareParams, encodeShareLink, type SharedPayload } from './storage/share.ts'
  import {
    extractUserSettings,
    loadLibrary,
    resolveInitialSettings,
    saveLastQuery,
    saveLibrary,
    saveSettings,
    validateDuration,
    validateMute,
    validateRamp,
    validateSettings,
  } from './storage/persistence.ts'

  let appState: AppState = $state(DEFAULT_STATE)
  let currentTab: 'deck' | 'library' | 'lab' | 'sys' = $state('deck')
  let library: Library = $state(loadLibrary())
  let gridMode = $state<GridMode>('state')
  let selectedBeat: number | null = $state(null)
  let sharedPayload: SharedPayload | null = $state(null)
  let toast = $state('')
  let toastTimer: ReturnType<typeof setTimeout> | undefined

  let currentBeat = $state(-1)
  let currentSub = $state(-1)

  let ctx: AudioContext | null = null
  const clock = new MetronomeClock()
  let audioSessionSet = false
  let wakeLockSentinel: WakeLockSentinel | null = null

  // The Lab: Pending drafts for the Apply-workflow settings (ramp / mute / duration)
  let pendingRamp: TempoRamp = $state({ ...DEFAULT_STATE.ramp })
  let pendingMute: MutePattern = $state({ ...DEFAULT_STATE.mute })
  let pendingDuration: DurationConfig = $state({ ...DEFAULT_STATE.duration })
  let justApplied = $state(false)
  let appliedFlashTimer: ReturnType<typeof setTimeout> | undefined

  let rampBlocked = $derived(isRampBlocked(pendingRamp))

  function applyPendingSettings() {
    if (rampBlocked) return
    clock.stop()
    // Cleared or out-of-range number fields fall back to defaults instead of reaching the engine.
    appState.ramp = validateRamp(pendingRamp)
    appState.mute = validateMute(pendingMute)
    appState.duration = validateDuration(pendingDuration)
    revertPendingSettings()
    syncClock()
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

  /** Ensure AudioContext is created, unlocked, and running */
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

      // iOS unlock: play a silent buffer synchronously in the same gesture
      const buf = ctx.createBuffer(1, 1, ctx.sampleRate)
      const src = ctx.createBufferSource()
      src.buffer = buf
      src.connect(ctx.destination)
      src.start(0)

      clock.ensure(ctx)
      await ctx.resume()
    } catch (_) {}
  }

  async function updateWakeLock() {
    if (!('wakeLock' in navigator)) return
    if (appState.wakeLock) {
      try {
        if (!wakeLockSentinel) {
          wakeLockSentinel = await navigator.wakeLock.request('screen')
          wakeLockSentinel.addEventListener('release', () => {
            wakeLockSentinel = null
          })
        }
      } catch (_) {
        wakeLockSentinel = null
      }
    } else {
      if (wakeLockSentinel) {
        try {
          await wakeLockSentinel.release()
        } catch (_) {}
        wakeLockSentinel = null
      }
    }
  }

  function toggleWakeLock() {
    appState.wakeLock = !appState.wakeLock
    updateWakeLock()
  }

  function syncClock() {
    clock.setBpm(appState.bpm)
    clock.setGrid(appState.grid)
    clock.setSound(appState.sound)
    clock.setVolume(appState.volume)
    clock.setPan(appState.pan)
    clock.setRamp(appState.ramp)
    clock.setMute(appState.mute)
    clock.setDuration(appState.duration)
  }

  clock.callbacks.onBeat = (beatIndex: number, subIndex: number) => {
    currentBeat = beatIndex
    currentSub = subIndex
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
    currentSub = -1
  }

  async function togglePlay() {
    await ensureAudio()
    if (appState.running) {
      clock.stop()
    } else {
      if (appState.ramp.active) setBpm(appState.ramp.startBpm)
      syncClock()
      clock.start()
      appState.elapsedSec = 0
      appState.elapsedBars = 0
      appState.running = true
      if (appState.wakeLock) updateWakeLock()
    }
  }

  // Tap Tempo
  let tapTimes: number[] = []
  const TAP_WINDOW = 2000
  let tapBpmDisplay = $state('TEMPO')

  function tapTempo() {
    const now = performance.now()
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
      const computedBpm = Math.round(60000 / avg)
      if (computedBpm >= 20 && computedBpm <= 300) {
        setBpm(computedBpm)
        tapBpmDisplay = `${computedBpm} BPM`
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

  // BPM Terminal: Tap to Edit vs Swipe to Scrub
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
    bpmInputEl?.blur()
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
      startBpmEdit()
    }
  }

  function onBpmWheel(event: WheelEvent) {
    const magnitude = Math.abs(event.deltaY) > 40 ? 5 : 1
    const delta = event.deltaY > 0 ? -magnitude : magnitude
    changeBpm(delta)
  }

  // Meter: presets, pulse, accent groups
  function applyPreset(preset: MeterPreset) {
    appState.grid = presetGrid(preset)
    appState.pulse = { ...preset.pulse }
    selectedBeat = null
    syncClock()
  }

  /** The pulse only names the note the BPM counts; it never changes playback. */
  function setPulse(pulse: Pulse) {
    appState.pulse = pulse
  }

  function setGroups(groups: number[]) {
    appState.grid = buildGrid(groups, appState.grid)
    selectedBeat = null
    syncClock()
  }

  function updateGrid(next: Grid) {
    appState.grid = next
    syncClock()
  }

  // Grid editing
  let clickScope: BeatScope = $derived(
    gridMode === 'clicks' && selectedBeat !== null && selectedBeat < appState.grid.length ? selectedBeat : null
  )

  function tapBeat(index: number) {
    if (gridMode === 'state') {
      ensureAudio()
      updateGrid(cycleCell(appState.grid, index))
    } else {
      selectedBeat = selectedBeat === index ? null : index
    }
  }

  function setGridMode(mode: GridMode) {
    gridMode = mode
    if (mode === 'state') selectedBeat = null
  }

  function handleAppend() {
    updateGrid(appendBlock(appState.grid))
  }

  function handleRemoveLast() {
    updateGrid(removeLastBlock(appState.grid))
  }

  // Clicks: count, individual toggles and macros for one beat or all of them
  function setClicks(count: number) {
    updateGrid(setClickCount(appState.grid, clickScope, count))
    currentSub = 0
  }

  function toggleClickAt(clickIndex: number) {
    updateGrid(toggleClick(appState.grid, clickScope, clickIndex))
  }

  function applyMacro(macro: ClickMacro) {
    updateGrid(applyClickMacro(appState.grid, clickScope, macro))
  }

  // Library: loose songs + albums
  function commitLibrary(next: Library) {
    library = next
    saveLibrary(library)
  }

  function flashToast(message: string) {
    toast = message
    clearTimeout(toastTimer)
    toastTimer = setTimeout(() => { toast = '' }, 2200)
  }

  let activeRef = $derived(appState.activeSongId ? findSong(library, appState.activeSongId) : null)
  // The cue walks the loaded song's container; before any song is loaded, the browsed album.
  let cueAlbumId = $derived(activeRef ? activeRef.albumId : appState.activeAlbumId)
  let cueSongs = $derived(songsIn(library, cueAlbumId))
  let cueAlbumName = $derived(
    cueAlbumId === null ? 'LOOSE SONGS' : (library.albums.find((a) => a.id === cueAlbumId)?.name ?? '—')
  )
  let cueIndex = $derived(cueSongs.findIndex((s) => s.id === appState.activeSongId))
  // Nothing to step to when the only song is the one already loaded.
  let cuePrev = $derived(cueSongs.length > 1 || cueIndex < 0 ? adjacentSong(cueSongs, appState.activeSongId, -1) : null)
  let cueNext = $derived(cueSongs.length > 1 || cueIndex < 0 ? adjacentSong(cueSongs, appState.activeSongId, 1) : null)

  let browsedAlbum = $derived(library.albums.find((a) => a.id === appState.activeAlbumId) ?? null)
  let browsedSongs = $derived(songsIn(library, appState.activeAlbumId))

  function putOnDeck(bpm: number, grid: Grid, pulse: Pulse) {
    setBpm(bpm)
    appState.grid = cloneGrid(grid)
    appState.pulse = { ...pulse }
    selectedBeat = null
    syncClock()
  }

  function loadSong(song: Song, albumId: string | null) {
    appState.activeSongId = song.id
    appState.activeAlbumId = albumId
    putOnDeck(song.bpm, song.grid, song.pulse)
  }

  function cueSong(delta: number) {
    const song = adjacentSong(cueSongs, appState.activeSongId, delta)
    if (song) loadSong(song, cueAlbumId)
  }

  function selectAlbum(value: string) {
    appState.activeAlbumId = value === '' ? null : value
  }

  function createAlbum() {
    const name = prompt('New album name:', 'NEW ALBUM')?.trim()
    if (!name) return
    const album: Album = { id: newId('album'), name: name.toUpperCase().slice(0, 60), songs: [] }
    commitLibrary(addAlbum(library, album))
    appState.activeAlbumId = album.id
  }

  function saveDeckAsSong() {
    const title = prompt('Song title:', 'NEW SONG')?.trim()
    if (!title) return
    const song: Song = {
      id: newId('song'),
      title: title.toUpperCase().slice(0, 60),
      bpm: appState.bpm,
      pulse: { ...appState.pulse },
      grid: cloneGrid(appState.grid),
    }
    commitLibrary(addSong(library, appState.activeAlbumId, song))
    appState.activeSongId = song.id
  }

  function deleteSong(song: Song) {
    if (!confirm(`Delete "${song.title}"?`)) return
    commitLibrary(removeSong(library, song.id))
    if (appState.activeSongId === song.id) appState.activeSongId = null
  }

  function deleteAlbum(album: Album) {
    if (!confirm(`Delete album "${album.name}" and its ${album.songs.length} songs?`)) return
    commitLibrary(removeAlbum(library, album.id))
    if (activeRef?.albumId === album.id) appState.activeSongId = null
    if (appState.activeAlbumId === album.id) appState.activeAlbumId = library.albums[0]?.id ?? null
  }

  // Sharing: ?shared=true&data=... opens a save prompt (see ShareDialog)
  async function shareLink(payload: SharedPayload, title: string) {
    const url = await encodeShareLink(location.origin + location.pathname, payload)
    if (navigator.share) {
      try {
        await navigator.share({ title, url })
        return
      } catch (e) {
        if ((e as DOMException)?.name === 'AbortError') return
      }
    }
    try {
      await navigator.clipboard.writeText(url)
      flashToast('SHARE LINK COPIED')
    } catch (_) {
      prompt('Copy this share link:', url)
    }
  }

  function acceptSharedSong(destination: SongDestination) {
    if (sharedPayload?.kind !== 'song') return
    const saved = saveImportedSong(library, sharedPayload.song, destination)
    commitLibrary(saved.library)
    loadSong(saved.song, saved.albumId)
    sharedPayload = null
    currentTab = 'deck'
    flashToast('SONG SAVED')
  }

  function acceptSharedAlbum() {
    if (sharedPayload?.kind !== 'album') return
    const saved = saveImportedAlbum(library, sharedPayload.album)
    commitLibrary(saved.library)
    appState.activeAlbumId = saved.album.id
    sharedPayload = null
    currentTab = 'library'
    flashToast('ALBUM ADDED')
  }

  function loadSharedOnly() {
    if (sharedPayload?.kind !== 'song') return
    const { song } = sharedPayload
    appState.activeSongId = null
    putOnDeck(song.bpm, song.grid, song.pulse)
    sharedPayload = null
    currentTab = 'deck'
  }

  // System Sound, Pan, Volume
  function selectSound(s: SoundName) {
    appState.sound = s
    clock.setSound(s)
  }

  function selectPan(p: 'left' | 'center' | 'right') {
    appState.pan = p
    clock.setPan(p)
  }

  function onVolumeChange(e: Event) {
    const val = Number((e.target as HTMLInputElement).value) / 100
    appState.volume = val
    clock.setVolume(val)
  }

  // Raw JSON Backup & Sharing
  let jsonExportText = $derived(
    JSON.stringify(
      {
        version: 2,
        exportedAt: new Date().toISOString(),
        settings: extractUserSettings(appState),
        library,
      },
      null,
      2
    )
  )

  let copySuccess = $state(false)
  async function copyJson() {
    try {
      await navigator.clipboard.writeText(jsonExportText)
      copySuccess = true
      setTimeout(() => { copySuccess = false }, 2000)
    } catch (_) {
      alert('Unable to access clipboard. Please manually select and copy the text.')
    }
  }

  function importJson() {
    const raw = prompt('Paste Cliknoet JSON data here:')
    if (!raw) return
    try {
      const data = JSON.parse(raw)
      const imported = validateLibrary(data.library)
      if (imported) commitLibrary(imported)
      if (data.settings) {
        const valid = validateSettings(data.settings)
        appState.bpm = valid.bpm
        appState.grid = valid.grid
        appState.pulse = valid.pulse
        appState.sound = valid.sound
        appState.volume = valid.volume
        appState.pan = valid.pan
        appState.activeAlbumId = valid.activeAlbumId
        appState.activeSongId = valid.activeSongId
        normalizeSelection()
        syncClock()
      }
      alert('Library & settings successfully imported!')
    } catch (_) {
      alert('Invalid JSON data. Please check and try again.')
    }
  }

  /** Drop active ids that point at songs/albums that no longer exist. */
  function normalizeSelection() {
    if (appState.activeSongId && !findSong(library, appState.activeSongId)) appState.activeSongId = null
    if (appState.activeAlbumId && !library.albums.some((a) => a.id === appState.activeAlbumId)) {
      appState.activeAlbumId = library.albums[0]?.id ?? null
    }
  }

  function handleKeydown(e: KeyboardEvent) {
    const t = e.target as HTMLElement | null
    if (t && (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName))) return
    if (e.metaKey || e.ctrlKey || e.altKey) return
    if (e.key === 'PageDown' || e.key === 'ArrowRight') { e.preventDefault(); cueSong(1) }
    else if (e.key === 'PageUp' || e.key === 'ArrowLeft') { e.preventDefault(); cueSong(-1) }
  }

  function handleVisibility() {
    if (!document.hidden) {
      clock.resume()
      if (appState.wakeLock) updateWakeLock()
    }
  }

  onMount(() => {
    const search = location.search
    document.addEventListener('visibilitychange', handleVisibility)
    document.addEventListener('keydown', handleKeydown)
    const initial = resolveInitialSettings(search)
    appState.bpm = initial.bpm
    appState.grid = initial.grid.length > 0 ? initial.grid : createGrid(4)
    appState.pulse = initial.pulse
    appState.sound = initial.sound
    appState.volume = initial.volume
    appState.pan = initial.pan
    appState.wakeLock = initial.wakeLock
    appState.activeAlbumId = initial.activeAlbumId
    appState.activeSongId = initial.activeSongId
    normalizeSelection()
    appState.ramp = initial.ramp
    appState.mute = initial.mute
    appState.duration = initial.duration
    pendingRamp = { ...initial.ramp }
    pendingMute = { ...initial.mute }
    pendingDuration = { ...initial.duration }

    // The sync effect below rewrites the URL, so read share params first.
    decodeShareParams(search).then((payload) => {
      if (payload) sharedPayload = payload
    })

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility)
      document.removeEventListener('keydown', handleKeydown)
      clearTimeout(toastTimer)
      if (wakeLockSentinel) wakeLockSentinel.release().catch(() => {})
    }
  })

  // URL & LocalStorage sync
  let syncTimer: ReturnType<typeof setTimeout> | undefined
  $effect(() => {
    const url = encodeToUrl({
      bpm: appState.bpm,
      grid: appState.grid,
      pulse: appState.pulse,
    })

    // Snapshot synchronously: reads inside the timeout are not tracked by the effect.
    const settings = extractUserSettings(appState)

    clearTimeout(syncTimer)
    syncTimer = setTimeout(() => {
      saveSettings(settings)
      saveLastQuery(url)
      history.replaceState(null, '', url)
    }, 150)
  })

  // Elapsed timer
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

<div class="app-frame">

  <!-- Top System Header -->
  <header class="status-bar">
    <div class="status-brand">
      <span>CLIKNOET</span>
      <span class="status-pill">PWA / RAW</span>
    </div>
    <div class="status-indicators">
      <span class="indicator" class:on={appState.wakeLock} title="Screen Wake Lock">
        LOCK: {appState.wakeLock ? 'ON' : 'OFF'}
      </span>
      <span class="indicator on" title="Audio Engine">
        AUDIO: OK
      </span>
    </div>
  </header>

  <!-- Scrollable Screen Workspace -->
  <main class="screen-container">

    <!-- ========================================================
         SCREEN 1: METRONOME (THE DECK)
         ======================================================== -->
    <section class="screen" class:active={currentTab === 'deck'} id="tab-deck">

      <!-- Rehearsal cue: current song with previous/next one tap away -->
      <SongCue
        albumName={cueAlbumName}
        position={cueIndex + 1}
        total={cueSongs.length}
        current={activeRef?.song ?? null}
        prev={cuePrev}
        next={cueNext}
        wrapsPrev={cuePrev !== null && cueIndex === 0}
        wrapsNext={cueNext !== null && cueIndex === cueSongs.length - 1}
        onPrev={() => cueSong(-1)}
        onNext={() => cueSong(1)}
      />

      <!-- Time signature: presets, pulse, accent groups -->
      <MeterEditor
        grid={appState.grid}
        pulse={appState.pulse}
        onPreset={applyPreset}
        onPulse={setPulse}
        onGroups={setGroups}
      />

      <!-- BPM Terminal -->
      <div class="bpm-terminal">
        <!-- Left: Slower Steppers -->
        <div class="stepper-col left">
          <button type="button" class="step-btn" onclick={() => changeBpm(-5)}>&#8722;5</button>
          <button type="button" class="step-btn" onclick={() => changeBpm(-1)}>&#8722;1</button>
          <button type="button" class="step-btn macro" onclick={halveBpm}>/2</button>
        </div>

        <!-- Center: Giant Readout & Scrub -->
        <div
          class="bpm-readout"
          bind:this={scrubContainerEl}
          role="group"
          aria-label="BPM display: tap to type, swipe to change"
          title="Drag up/down to scrub tempo · Tap to edit"
          onwheel={onBpmWheel}
          onpointerdown={scrubDown}
          onpointermove={scrubMove}
          onpointerup={scrubUp}
          onpointercancel={scrubUp}
        >
          <span class="bpm-sub">TEMPO / M.M.</span>
          {#if bpmEditing}
            <input
              class="bpm-digits-input"
              bind:this={bpmInputEl}
              value={bpmDraft}
              oninput={(e) => bpmDraft = e.currentTarget.value}
              onkeydown={(e) => {
                if (e.key === 'Enter') { e.preventDefault(); commitBpmEdit() }
                else if (e.key === 'Escape') { cancelBpmEdit() }
              }}
              onblur={commitBpmEdit}
              aria-label="BPM value"
            />
          {:else}
            <span class="bpm-digits">{appState.bpm}</span>
          {/if}
          <span class="bpm-hint">&#9650; DRAG TO SCRUB &#9660;</span>
        </div>

        <!-- Right: Faster Steppers -->
        <div class="stepper-col right">
          <button type="button" class="step-btn" onclick={() => changeBpm(1)}>+1</button>
          <button type="button" class="step-btn" onclick={() => changeBpm(5)}>+5</button>
          <button type="button" class="step-btn macro" onclick={doubleBpm}>*2</button>
        </div>
      </div>

      <!-- Master Transport: Play + Giant Tap -->
      <div class="master-controls">
        <button
          type="button"
          class="btn-master-play"
          class:running={appState.running}
          onclick={togglePlay}
          aria-label={appState.running ? 'Stop Metronome' : 'Start Metronome'}
        >
          <span>{appState.running ? '■' : '►'}</span>
          <span>{appState.running ? 'STOP' : 'PLAY'}</span>
        </button>
        <button type="button" class="btn-tap-tempo" onclick={tapTempo}>
          <span>TAP</span>
          <span class="tap-label">{tapBpmDisplay}</span>
        </button>
      </div>

      <!-- Beat Sequencer Grid -->
      <BeatGrid
        grid={appState.grid}
        currentBeat={currentBeat}
        currentSub={currentSub}
        running={appState.running}
        mode={gridMode}
        selected={selectedBeat}
        onTap={tapBeat}
        onModeChange={setGridMode}
        onAppend={handleAppend}
        onRemoveLast={handleRemoveLast}
      />

      <!-- Clicks per beat: all beats, or the beat selected in Clicks mode -->
      <ClickEditor
        grid={appState.grid}
        scope={clickScope}
        onCount={setClicks}
        onToggle={toggleClickAt}
        onMacro={applyMacro}
      />

    </section>

    <!-- ========================================================
         SCREEN 2: SETLISTS & ALBUMS
         ======================================================== -->
    <section class="screen" class:active={currentTab === 'library'} id="tab-library">

      <div class="setlist-header-row">
        <div>
          <div class="section-tag" style="margin-bottom: 0.2rem;">Library</div>
          <select
            class="album-selector"
            aria-label="Album"
            value={appState.activeAlbumId ?? ''}
            onchange={(e) => selectAlbum(e.currentTarget.value)}
          >
            <option value="">LOOSE SONGS ({library.songs.length})</option>
            {#each library.albums as album}
              <option value={album.id}>{album.name} ({album.songs.length})</option>
            {/each}
          </select>
        </div>
        <button type="button" class="b-btn" style="padding: 0.4rem 0.6rem;" onclick={createAlbum}>+ ALBUM</button>
      </div>

      {#if browsedAlbum}
        <div class="action-bar">
          <button
            type="button"
            class="b-btn"
            disabled={browsedAlbum.songs.length === 0}
            onclick={() => browsedAlbum && shareLink({ kind: 'album', album: browsedAlbum }, browsedAlbum.name)}
          >SHARE ALBUM</button>
          <button type="button" class="b-btn" onclick={() => browsedAlbum && deleteAlbum(browsedAlbum)}>DELETE ALBUM</button>
        </div>
      {/if}

      <div class="section-tag">Songs (tap to load onto the deck)</div>

      <div class="song-list">
        {#each browsedSongs as song, idx (song.id)}
          {@const isLoaded = song.id === appState.activeSongId}
          <div class="song-card" class:loaded={isLoaded}>
            <button
              type="button"
              class="song-main"
              onclick={() => {
                loadSong(song, appState.activeAlbumId)
                currentTab = 'deck'
              }}
            >
              <span class="song-index">{String(idx + 1).padStart(2, '0')}</span>
              <span class="song-name">{song.title}</span>
              <span class="song-specs">
                <span>{song.bpm} BPM</span>
                <span>{formatTimeSig(song.grid.length, song.pulse)}</span>
              </span>
            </button>
            <button
              type="button"
              class="song-action"
              title="Share song"
              aria-label="Share {song.title}"
              onclick={() => shareLink({ kind: 'song', song }, song.title)}
            >&#8599;</button>
            <button
              type="button"
              class="song-action"
              title="Delete song"
              aria-label="Delete {song.title}"
              onclick={() => deleteSong(song)}
            >&#10005;</button>
          </div>
        {:else}
          <div class="song-empty">No songs here yet.</div>
        {/each}
      </div>

      <button type="button" class="btn-add-item" onclick={saveDeckAsSong}>
        + SAVE DECK AS SONG IN {browsedAlbum ? browsedAlbum.name : 'LOOSE SONGS'}
      </button>

    </section>

    <!-- ========================================================
         SCREEN 3: THE LAB (PRACTICE TRAINERS)
         ======================================================== -->
    <section class="screen" class:active={currentTab === 'lab'} id="tab-lab">

      <!-- Tempo Ramp / Speed Ladder -->
      <div class="tool-panel">
        <div class="tool-header">
          <span class="tool-title">Tempo Ramp (Speed Ladder)</span>
          <label class="toggle-switch">
            <input type="checkbox" bind:checked={pendingRamp.active} />
            <span class="indicator-box"></span>
          </label>
        </div>
        <div class="tool-row">
          <label for="ramp-start">Start BPM</label>
          <input id="ramp-start" class="b-input-num" type="number" min="20" max="300" bind:value={pendingRamp.startBpm} />
          <label for="ramp-end">End BPM</label>
          <input id="ramp-end" class="b-input-num" type="number" min="20" max="300" bind:value={pendingRamp.endBpm} />
        </div>
        <div class="tool-row">
          <label for="ramp-step">Step</label>
          <input id="ramp-step" class="b-input-num" type="number" min="0.1" max="20" step="0.1" bind:value={pendingRamp.step} />
          <select
            class="b-input-num"
            style="width: 120px;"
            aria-label="Ramp step mode"
            value={pendingRamp.perBar ? 'bar' : 'sec'}
            onchange={(e) => (pendingRamp.perBar = e.currentTarget.value === 'bar')}
          >
            <option value="bar">BPM / BAR</option>
            <option value="sec">BPM / SEC</option>
          </select>
        </div>
        <div class="tool-row">
          <label for="ramp-max">Max BPM</label>
          <input id="ramp-max" class="b-input-num" type="number" min="20" max="300" bind:value={pendingRamp.maxBpm} />
        </div>
        <div style="font-size: 0.72rem; color: var(--b-text-dim);">
          {#if rampBlocked}
            Start and End BPM are equal, so the ramp cannot move. Change one to apply.
          {:else}
            Play starts at {pendingRamp.startBpm} BPM and moves {pendingRamp.step} BPM {pendingRamp.perBar ? 'every bar' : 'every second'} toward {pendingRamp.endBpm}.
          {/if}
        </div>
      </div>

      <!-- Gap Click / Mute Trainer -->
      <div class="tool-panel">
        <div class="tool-header">
          <span class="tool-title">Gap Click (Inner Clock Trainer)</span>
          <label class="toggle-switch">
            <input type="checkbox" bind:checked={pendingMute.active} />
            <span class="indicator-box"></span>
          </label>
        </div>
        <div class="tool-row">
          <label for="mute-on">Bars Audible (On)</label>
          <input id="mute-on" class="b-input-num" type="number" min="1" max="32" bind:value={pendingMute.barsOn} />
          <label for="mute-off">Bars Muted (Off)</label>
          <input id="mute-off" class="b-input-num" type="number" min="1" max="32" bind:value={pendingMute.barsOff} />
        </div>
        <div style="font-size: 0.72rem; color: var(--b-text-dim);">
          Plays {pendingMute.barsOn} bars audibly, then drops silent for {pendingMute.barsOff} bars to test pocket stability.
        </div>
      </div>

      <!-- Duration Limit -->
      <div class="tool-panel">
        <div class="tool-header">
          <span class="tool-title">Duration / Target</span>
          <label class="toggle-switch">
            <input type="checkbox" bind:checked={pendingDuration.active} />
            <span class="indicator-box"></span>
          </label>
        </div>
        <div class="tool-row">
          <label for="dur-val">Stop Target</label>
          <input id="dur-val" class="b-input-num" type="number" min="1" max="999" bind:value={pendingDuration.value} />
          <select class="b-input-num" style="width: 100px;" bind:value={pendingDuration.unit}>
            <option value="bars">BARS</option>
            <option value="sec">SECONDS</option>
            <option value="min">MINUTES</option>
          </select>
        </div>
      </div>

      <div class="action-bar" style="margin-top: 0.5rem;">
        <button type="button" class="b-btn primary" disabled={rampBlocked} onclick={applyPendingSettings}>
          {justApplied ? 'APPLIED TO ENGINE ✓' : 'APPLY TO ENGINE'}
        </button>
        <button type="button" class="b-btn" onclick={revertPendingSettings}>
          REVERT DRAFTS
        </button>
      </div>

    </section>

    <!-- ========================================================
         SCREEN 4: SYSTEM (AUDIO, WAKE LOCK, DATA)
         ======================================================== -->
    <section class="screen" class:active={currentTab === 'sys'} id="tab-sys">

      <!-- Screen Wake Lock -->
      <div class="sys-row">
        <div class="sys-label">
          <span class="sys-name">Screen Wake Lock</span>
          <span class="sys-desc">Keep screen awake while running behind kit</span>
        </div>
        <label class="toggle-switch">
          <input type="checkbox" checked={appState.wakeLock} onchange={toggleWakeLock} />
          <span class="indicator-box"></span>
        </label>
      </div>

      <!-- Sound Profile Selection -->
      <div class="sys-row" style="flex-direction: column; align-items: flex-start;">
        <div class="sys-label">
          <span class="sys-name">Sound Profile</span>
          <span class="sys-desc">High-piercing frequencies for drumming</span>
        </div>
        <div class="sound-chips">
          {#each SOUNDS as snd}
            <button
              type="button"
              class="chip-btn"
              class:active={appState.sound === snd.name}
              onclick={() => selectSound(snd.name)}
            >{snd.name.toUpperCase()}</button>
          {/each}
        </div>
      </div>

      <!-- In-Ear Stereo Pan Routing -->
      <div class="sys-row">
        <div class="sys-label">
          <span class="sys-name">In-Ear Routing</span>
          <span class="sys-desc">Stereo pan click channel</span>
        </div>
        <div class="sound-chips">
          <button
            type="button"
            class="chip-btn"
            class:active={appState.pan === 'left'}
            onclick={() => selectPan('left')}
          >L ONLY</button>
          <button
            type="button"
            class="chip-btn"
            class:active={appState.pan === 'center'}
            onclick={() => selectPan('center')}
          >CENTER</button>
          <button
            type="button"
            class="chip-btn"
            class:active={appState.pan === 'right'}
            onclick={() => selectPan('right')}
          >R ONLY</button>
        </div>
      </div>

      <!-- Master Volume -->
      <div class="sys-row" style="flex-direction: column; align-items: flex-start;">
        <div class="sys-label" style="width: 100%; display: flex; justify-content: space-between; flex-direction: row;">
          <span class="sys-name">Master Volume</span>
          <span class="sys-name" style="color: var(--b-signal);">{Math.round(appState.volume * 100)}%</span>
        </div>
        <input
          type="range"
          min="0"
          max="100"
          value={Math.round(appState.volume * 100)}
          oninput={onVolumeChange}
          style="width: 100%; accent-color: var(--b-signal); cursor: pointer;"
        />
      </div>

      <!-- Library Backup & Sharing -->
      <div class="sys-row" style="flex-direction: column; align-items: flex-start;">
        <div class="sys-label">
          <span class="sys-name">Library Backup & Sharing</span>
          <span class="sys-desc">Raw JSON data (songs, albums, settings)</span>
        </div>
        <textarea class="raw-json-box" readonly value={jsonExportText}></textarea>
        <div class="action-bar" style="width: 100%;">
          <button type="button" class="b-btn primary" onclick={copyJson}>
            {copySuccess ? 'COPIED TO CLIPBOARD ✓' : 'COPY JSON'}
          </button>
          <button type="button" class="b-btn" onclick={importJson}>IMPORT JSON</button>
        </div>
      </div>

    </section>

  </main>

  <!-- Bottom Tab Navigation Deck (Thumb Accessible) -->
  <!-- svelte-ignore a11y_no_noninteractive_element_to_interactive_role -->
  <nav class="tab-deck" role="tablist">
    <button
      type="button"
      class="tab-btn"
      class:active={currentTab === 'deck'}
      onclick={() => currentTab = 'deck'}
    >
      <span class="tab-ico">■</span>
      <span class="tab-txt">Metronome</span>
    </button>
    <button
      type="button"
      class="tab-btn"
      class:active={currentTab === 'library'}
      onclick={() => currentTab = 'library'}
    >
      <span class="tab-ico">≡</span>
      <span class="tab-txt">Library</span>
    </button>
    <button
      type="button"
      class="tab-btn"
      class:active={currentTab === 'lab'}
      onclick={() => currentTab = 'lab'}
    >
      <span class="tab-ico">▲</span>
      <span class="tab-txt">The Lab</span>
    </button>
    <button
      type="button"
      class="tab-btn"
      class:active={currentTab === 'sys'}
      onclick={() => currentTab = 'sys'}
    >
      <span class="tab-ico">⚙</span>
      <span class="tab-txt">System</span>
    </button>
  </nav>

  {#if sharedPayload}
    <ShareDialog
      payload={sharedPayload}
      albums={library.albums.map((a) => ({ id: a.id, name: a.name }))}
      onSaveSong={acceptSharedSong}
      onSaveAlbum={acceptSharedAlbum}
      onLoadOnly={loadSharedOnly}
      onDismiss={() => (sharedPayload = null)}
    />
  {/if}

  {#if toast}
    <div class="toast" role="status">{toast}</div>
  {/if}

</div>
