<script lang="ts">
  import { onMount } from 'svelte'
  import Banner from './lib/Banner.svelte'
  import DeckScreen from './lib/DeckScreen.svelte'
  import PracticeScreen from './lib/PracticeScreen.svelte'
  import LibraryScreen from './lib/LibraryScreen.svelte'
  import SettingsScreen from './lib/SettingsScreen.svelte'
  import Dialog from './lib/Dialog.svelte'
  import PinnedTransport from './lib/PinnedTransport.svelte'
  import TabBar from './lib/TabBar.svelte'
  import Toast from './lib/Toast.svelte'
  import { provideCtrl, type Actions, type BarModel, type Ctrl, type Draft, type DialogSpec, type Ui } from './lib/ctrl.ts'
  import { MetronomeClock } from './audio/clock.ts'
  import type { AppState } from './domain/state.ts'
  import { DEFAULT_STATE } from './domain/state.ts'
  import type { BeatGrid as Grid } from './domain/beatGrid.ts'
  import {
    appendBlock,
    removeLastBlock,
    clampSelection,
    cloneGrid,
    createGrid,
    cycleCell,
    scopeClicksDiffer,
    stepClickCount,
    toggleClick,
    toggleInSelection,
  } from './domain/beatGrid.ts'
  import { clampBpm, italianMark } from './domain/bpm.ts'
  import { isRampBlocked } from './domain/tempoRamp.ts'
  import type { Practice } from './domain/practice.ts'
  import { clonePractice, validatePractice } from './domain/practice.ts'
  import type { MeterPreset } from './domain/timeSignatures.ts'
  import {
    DEFAULT_PRESETS,
    cleanPresetName,
    clonePresets,
    matchPreset,
    meterLabel,
    movePreset,
    presetByName,
    presetNameProblem,
    removePreset,
    upsertPreset,
  } from './domain/timeSignatures.ts'
  import type { Album, Library, Song } from './domain/library.ts'
  import {
    addAlbum,
    addSong,
    adjacentSong,
    findSong,
    isDeckModified,
    moveSongBy,
    moveSongToAlbum,
    newId,
    removeAlbum,
    removeSong,
    renameAlbum,
    renameSong,
    saveImportedAlbum,
    saveImportedSong,
    songsIn,
    updateSong,
    validateLibrary,
  } from './domain/library.ts'
  import { encodeToUrl } from './storage/url.ts'
  import { decodeShareParams, encodeShareLink, type SharedPayload } from './storage/share.ts'
  import {
    extractUserSettings,
    loadHoldLearned,
    loadLibrary,
    resolveInitialSettings,
    saveLastQuery,
    saveHoldLearned,
    saveLibrary,
    saveSettings,
    validateSettings,
  } from './storage/persistence.ts'

  let appState: AppState = $state(DEFAULT_STATE)
  let library: Library = $state(loadLibrary())
  let applied = $state(false)
  let appliedTimer: ReturnType<typeof setTimeout> | undefined
  let toastTimer: ReturnType<typeof setTimeout> | undefined

  const ui: Ui = $state({
    tab: 'deck',
    selectedBeats: [],
    holdLearned: loadHoldLearned(),
    libraryAlbum: false,
    currentBeat: -1,
    currentSub: -1,
    countingIn: false,
    flashTick: 0,
    flashAccent: false,
    toast: null,
    banner: null,
    dialog: null,
    shared: null,
    tapBpm: null,
  })

  // Practice edits wait here until Apply
  const draft: Draft = $state({
    ramp: { ...DEFAULT_STATE.ramp },
    mute: { ...DEFAULT_STATE.mute },
    duration: { ...DEFAULT_STATE.duration },
    autoAdvance: false,
  })

  let ctx: AudioContext | null = null
  const clock = new MetronomeClock()
  let audioSessionSet = false
  let wakeLockSentinel: WakeLockSentinel | null = null

  /* ---------------- derived ---------------- */
  // Empty = no selection: click edits apply to every beat. Beats the bar no longer has drop out.
  const selection = $derived(clampSelection(ui.selectedBeats, appState.grid.length))
  const activeRef = $derived(appState.activeSongId ? findSong(library, appState.activeSongId) : null)
  // The cue walks the loaded song's container; before any song is loaded, the browsed album.
  const cueAlbumId = $derived(activeRef ? activeRef.albumId : appState.activeAlbumId)
  const cueSongs = $derived(songsIn(library, cueAlbumId))
  const cueIndex = $derived(cueSongs.findIndex((s) => s.id === appState.activeSongId))
  const cueAlbumName = $derived(
    cueAlbumId === null ? 'LOOSE SONGS' : (library.albums.find((a) => a.id === cueAlbumId)?.name ?? '-'),
  )
  // Nothing to step to when the only song is the one already loaded.
  const cuePrev = $derived(cueSongs.length > 1 || cueIndex < 0 ? adjacentSong(cueSongs, appState.activeSongId, -1) : null)
  const cueNext = $derived(cueSongs.length > 1 || cueIndex < 0 ? adjacentSong(cueSongs, appState.activeSongId, 1) : null)
  const modified = $derived(
    activeRef
      ? isDeckModified({ bpm: appState.bpm, grid: appState.grid, practice: currentPractice() }, activeRef.song)
      : false,
  )
  const draftDirty = $derived(JSON.stringify(draft) !== JSON.stringify(practiceOf(appState)))

  const status = $derived.by(() => {
    if (!appState.running) return { barNumber: null, remaining: null, ramp: null }
    const d = appState.duration
    let remaining: string | null = null
    if (d.active && !ui.countingIn) {
      if (d.unit === 'bars') {
        const left = Math.max(0, d.value - appState.elapsedBars)
        remaining = `${left} bar${left === 1 ? '' : 's'} left`
      } else {
        const left = Math.max(0, Math.ceil(d.value * (d.unit === 'min' ? 60 : 1) - appState.elapsedSec))
        remaining = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')} left`
      }
    }
    const r = appState.ramp
    return {
      barNumber: ui.countingIn ? null : appState.elapsedBars + 1,
      remaining,
      ramp: r.active ? `${appState.bpm} to ${r.endBpm} BPM` : null,
    }
  })

  const view = {
    get library() { return library },
    get albums() { return library.albums },
    get cueAlbumName() { return cueAlbumName },
    get cueIndex() { return cueIndex },
    get cueTotal() { return cueSongs.length },
    get current() { return activeRef?.song ?? null },
    get cuePrev() { return cuePrev },
    get cueNext() { return cueNext },
    get browsedAlbumId() { return appState.activeAlbumId },
    get browsedSongs() { return songsIn(library, appState.activeAlbumId) },
    get label() { return meterLabel(appState.grid, appState.meterName, appState.presets) },
    get modified() { return modified },
    get italian() { return italianMark(appState.bpm) },
    get status() { return status },
    get rampBlocked() { return isRampBlocked(draft.ramp) },
    get applied() { return applied },
    get draftDirty() { return draftDirty },
  }

  /* ---------------- overlays ---------------- */
  function showToast(message: string, undo?: () => void) {
    ui.toast = { message, undo }
    clearTimeout(toastTimer)
    toastTimer = setTimeout(() => { ui.toast = null }, undo ? 6000 : 2400)
  }

  function openDialog(spec: DialogSpec) {
    ui.dialog = spec
  }

  /* ---------------- audio ---------------- */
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
      if (!AC) {
        ui.banner = 'This browser cannot play audio.'
        return
      }
      ctx = new AC()
      ctx.onstatechange = () => {
        if (ctx?.state === 'running') ui.banner = null
        else if (appState.running) ui.banner = 'Audio was stopped by the browser. Tap Play to resume.'
      }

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
    } else if (wakeLockSentinel) {
      try {
        await wakeLockSentinel.release()
      } catch (_) {}
      wakeLockSentinel = null
    }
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
    clock.setCountIn(appState.countIn)
  }

  clock.callbacks.onBeat = (beatIndex: number, subIndex: number, barIndex: number) => {
    ui.currentBeat = beatIndex
    ui.currentSub = subIndex
    ui.countingIn = barIndex < 0
    if (subIndex === 0 && appState.flash) {
      ui.flashTick++
      ui.flashAccent = appState.grid[beatIndex]?.state === 'accent'
    }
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
    ui.currentBeat = -1
    ui.currentSub = -1
    ui.countingIn = false
  }

  clock.callbacks.onFinish = () => {
    if (!appState.autoAdvance) return
    const next = adjacentSong(cueSongs, appState.activeSongId, 1)
    if (!next || next.id === appState.activeSongId) return
    loadSong(next, cueAlbumId)
    void togglePlay()
  }

  async function togglePlay() {
    await ensureAudio()
    if (ctx && ctx.state !== 'running') {
      ui.banner = 'Audio is blocked by the browser. Tap Play again.'
      return
    }
    ui.banner = null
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

  /* ---------------- tempo ---------------- */
  let tapTimes: number[] = []
  const TAP_WINDOW = 2000
  let tapClear: ReturnType<typeof setTimeout> | undefined

  function tapTempo() {
    const now = performance.now()
    if (tapTimes.length > 0 && now - tapTimes[tapTimes.length - 1] > TAP_WINDOW) tapTimes = []
    tapTimes.push(now)
    if (tapTimes.length >= 2) {
      const intervals: number[] = []
      for (let i = 1; i < tapTimes.length; i++) intervals.push(tapTimes[i] - tapTimes[i - 1])
      const avg = intervals.reduce((a, b) => a + b, 0) / intervals.length
      const computed = Math.round(60000 / avg)
      if (computed >= 20 && computed <= 300) {
        setBpm(computed)
        ui.tapBpm = computed
        clearTimeout(tapClear)
        tapClear = setTimeout(() => { ui.tapBpm = null }, TAP_WINDOW)
      }
    }
  }

  function nudge(delta: number) {
    appState.bpm = clampBpm(appState.bpm + delta)
    if (appState.running) clock.setBpm(appState.bpm)
  }

  function setBpm(value: number) {
    appState.bpm = clampBpm(value)
    if (appState.running) clock.setBpm(appState.bpm)
  }

  /* ---------------- the bar ---------------- */
  function updateGrid(next: Grid) {
    appState.grid = next
    syncClock()
  }

  /** Apply an edit; offer Undo when it overwrites beats that were not all alike. */
  function editBar(next: Grid, message: string, offerUndo: boolean) {
    const before = cloneGrid(appState.grid)
    const beforeName = appState.meterName
    updateGrid(next)
    if (offerUndo) showToast(message, () => { updateGrid(before); appState.meterName = beforeName })
  }

  function resetSelection() {
    ui.selectedBeats = []
  }

  // Selection mode is simply "some beat is selected": deselecting the last one leaves it.
  function toggleSelect(index: number) {
    if (index < 0 || index >= appState.grid.length) return
    if (!ui.holdLearned) {
      ui.holdLearned = true
      saveHoldLearned()
    }
    ui.selectedBeats = toggleInSelection(selection, index)
  }

  function applyPreset(preset: MeterPreset) {
    // Undo only when the bar being replaced is not itself one of the presets
    const custom = !matchPreset(appState.grid, appState.presets)
    editBar(cloneGrid(preset.grid), `Set to ${preset.name}`, custom)
    appState.meterName = preset.name
    resetSelection()
  }

  /* ---------------- presets (Settings) ---------------- */
  function setPresets(next: MeterPreset[], message?: string) {
    const before = clonePresets(appState.presets)
    const beforeName = appState.meterName
    appState.presets = next
    if (appState.meterName && !presetByName(appState.meterName, next)) appState.meterName = null
    if (message) showToast(message, () => { appState.presets = before; appState.meterName = beforeName })
  }

  function savePreset(index: number | null, preset: MeterPreset) {
    if (presetNameProblem(preset.name, appState.presets, index)) return
    const old = index === null ? null : appState.presets[index]
    const next = upsertPreset(appState.presets, index, preset)
    // A renamed preset keeps labelling the bar it was labelling
    const name = cleanPresetName(preset.name)
    if (old && appState.meterName === old.name) appState.meterName = name
    setPresets(next)
    showToast(old ? `Preset ${name} saved` : `Preset ${name} added`)
  }

  function beatsWord(sel: number[]): string {
    if (sel.length === 0) return 'every beat'
    return sel.length === 1 ? `beat ${sel[0] + 1}` : `beats ${sel.map((i) => i + 1).join(', ')}`
  }

  /* ---------------- library ---------------- */
  function commitLibrary(next: Library) {
    library = next
    saveLibrary(library)
  }

  function practiceOf(s: { ramp: AppState['ramp']; mute: AppState['mute']; duration: AppState['duration']; autoAdvance: boolean }): Practice {
    return clonePractice({ ramp: s.ramp, mute: s.mute, duration: s.duration, autoAdvance: s.autoAdvance })
  }
  function currentPractice(): Practice {
    return practiceOf(appState)
  }

  function applyPractice(p: Practice) {
    appState.ramp = { ...p.ramp }
    appState.mute = { ...p.mute }
    appState.duration = { ...p.duration }
    appState.autoAdvance = p.autoAdvance
    resetDraft()
  }

  function resetDraft() {
    draft.ramp = { ...appState.ramp }
    draft.mute = { ...appState.mute }
    draft.duration = { ...appState.duration }
    draft.autoAdvance = appState.autoAdvance
  }

  function loadSong(song: Song, albumId: string | null) {
    appState.activeSongId = song.id
    appState.activeAlbumId = albumId
    setBpm(song.bpm)
    appState.grid = cloneGrid(song.grid)
    appState.meterName = song.meterName ?? null
    if (song.practice) applyPractice(song.practice)
    resetSelection()
    syncClock()
  }

  function ownedSong(title: string): Song {
    return {
      id: newId('song'),
      title: title.trim().toUpperCase().slice(0, 60),
      bpm: appState.bpm,
      grid: cloneGrid(appState.grid),
      ...(appState.meterName ? { meterName: appState.meterName } : {}),
      practice: currentPractice(),
    }
  }

  function createSong(title: string) {
    if (!title.trim()) return
    const song = ownedSong(title)
    commitLibrary(addSong(library, appState.activeAlbumId, song))
    appState.activeSongId = song.id
    showToast('Song saved')
  }

  async function share(payload: SharedPayload, title: string) {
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
      showToast('Share link copied')
    } catch (_) {
      openDialog({ kind: 'text', title: 'Share link', label: 'Select and copy this link.', value: url, readonly: true, confirmLabel: 'Done', onSubmit: () => {} })
    }
  }

  /* ---------------- JSON backup ---------------- */
  function backupText(): string {
    return JSON.stringify({ version: 3, exportedAt: new Date().toISOString(), settings: extractUserSettings(appState), library }, null, 2)
  }

  function importFromText(raw: string) {
    try {
      const data = JSON.parse(raw)
      const imported = validateLibrary(data.library)
      if (imported) commitLibrary(imported)
      if (data.settings) {
        const valid = validateSettings(data.settings)
        appState.bpm = valid.bpm
        appState.grid = valid.grid
        appState.meterName = valid.meterName
        appState.presets = clonePresets(valid.presets)
        appState.sound = valid.sound
        appState.volume = valid.volume
        appState.pan = valid.pan
        appState.activeAlbumId = valid.activeAlbumId
        appState.activeSongId = valid.activeSongId
        normalizeSelection()
        resetSelection()
        syncClock()
      }
      showToast('Backup imported')
    } catch (_) {
      showToast('That is not a Cliknoet backup')
    }
  }

  /** Drop active ids that point at songs/albums that no longer exist. */
  function normalizeSelection() {
    if (appState.activeSongId && !findSong(library, appState.activeSongId)) appState.activeSongId = null
    if (appState.activeAlbumId && !library.albums.some((a) => a.id === appState.activeAlbumId)) {
      appState.activeAlbumId = library.albums[0]?.id ?? null
    }
  }

  /* ---------------- actions ---------------- */
  const act: Actions = {
    togglePlay: () => { void togglePlay() },
    setTab: (tab) => { ui.tab = tab },

    nudge,
    setBpm,
    half: () => setBpm(Math.round(appState.bpm / 2)),
    double: () => setBpm(appState.bpm * 2),
    tap: tapTempo,

    applyPreset,
    setCountIn: (n) => { appState.countIn = n; clock.setCountIn(n) },

    savePreset,
    deletePreset: (index) => {
      const p = appState.presets[index]
      if (p) setPresets(removePreset(appState.presets, index), `Preset ${p.name} deleted`)
    },
    movePreset: (index, delta) => { setPresets(movePreset(appState.presets, index, delta)) },
    resetPresets: () => {
      openDialog({
        kind: 'confirm',
        title: 'Restore default presets?',
        label: 'Your presets are replaced by 4/4, 3/4, 2/4, 5/4, 6/8, 7/8, 9/8 and 12/8.',
        confirmLabel: 'Restore',
        danger: true,
        onSubmit: () => setPresets(clonePresets(DEFAULT_PRESETS), 'Default presets restored'),
      })
    },

    applyDraft: () => {
      if (isRampBlocked(draft.ramp)) return
      clock.stop()
      // The validators fix anything out of range on the way in
      const next = validatePractice({ ramp: draft.ramp, mute: draft.mute, duration: draft.duration, autoAdvance: draft.autoAdvance })
      if (next) applyPractice(next)
      syncClock()
      clearTimeout(appliedTimer)
      applied = true
      appliedTimer = setTimeout(() => { applied = false }, 1500)
    },
    revertDraft: resetDraft,

    loadSong,
    cue: (delta) => {
      const song = adjacentSong(cueSongs, appState.activeSongId, delta)
      if (song) loadSong(song, cueAlbumId)
    },
    openAlbum: (albumId) => { appState.activeAlbumId = albumId; ui.libraryAlbum = true },
    closeAlbum: () => { ui.libraryAlbum = false },
    loadAlbum: (albumId) => {
      const first = songsIn(library, albumId)[0]
      if (!first) return
      loadSong(first, albumId)
      ui.tab = 'deck'
    },
    newAlbum: () => openDialog({
      kind: 'name', title: 'New album', label: 'Album name', value: '', confirmLabel: 'Create',
      onSubmit: (name) => {
        const clean = name.trim().toUpperCase().slice(0, 60)
        if (!clean) return
        const album: Album = { id: newId('album'), name: clean, songs: [] }
        commitLibrary(addAlbum(library, album))
        appState.activeAlbumId = album.id
        ui.libraryAlbum = true
      },
    }),
    renameAlbumTo: (album, name) => {
      const next = name.trim().toUpperCase()
      if (next && next !== album.name) commitLibrary(renameAlbum(library, album.id, next))
    },
    deleteAlbum: (album) => openDialog({
      kind: 'confirm', title: 'Delete album', label: `Delete "${album.name}" and its ${album.songs.length} song${album.songs.length === 1 ? '' : 's'}?`,
      confirmLabel: 'Delete', danger: true,
      onSubmit: () => {
        commitLibrary(removeAlbum(library, album.id))
        if (activeRef?.albumId === album.id) appState.activeSongId = null
        if (appState.activeAlbumId === album.id) appState.activeAlbumId = library.albums[0]?.id ?? null
        ui.libraryAlbum = false
      },
    }),
    shareAlbum: (album) => { void share({ kind: 'album', album }, album.name) },
    saveSong: () => openDialog({
      kind: 'name', title: 'Save as a song', label: 'Song title', value: '', confirmLabel: 'Save', onSubmit: createSong,
    }),
    saveSongAsNew: () => openDialog({
      kind: 'name', title: 'Save as a new song', label: 'Song title', value: activeRef ? `${activeRef.song.title} (COPY)` : '', confirmLabel: 'Save', onSubmit: createSong,
    }),
    updateSong: () => {
      if (!activeRef) return
      commitLibrary(updateSong(library, activeRef.song.id, {
        bpm: appState.bpm,
        grid: cloneGrid(appState.grid),
        meterName: appState.meterName ?? undefined,
        practice: currentPractice(),
      }))
      showToast('Song updated')
    },
    revertSong: () => { if (activeRef) loadSong(activeRef.song, activeRef.albumId) },
    unloadSong: () => {
      if (!activeRef) return
      const albumId = activeRef.albumId
      const before = { songId: appState.activeSongId, albumId: appState.activeAlbumId, advance: appState.autoAdvance, draftAdvance: draft.autoAdvance }
      appState.activeSongId = null
      // The cue keeps walking the same album; auto-advance means nothing without a song.
      appState.activeAlbumId = albumId
      appState.autoAdvance = false
      draft.autoAdvance = false
      showToast('Song unloaded', () => {
        appState.activeSongId = before.songId
        appState.activeAlbumId = before.albumId
        appState.autoAdvance = before.advance
        draft.autoAdvance = before.draftAdvance
      })
    },
    renameSong: (song) => openDialog({
      kind: 'name', title: 'Rename song', label: 'Song title', value: song.title, confirmLabel: 'Rename',
      onSubmit: (title) => { if (title.trim()) commitLibrary(renameSong(library, song.id, title.trim().toUpperCase())) },
    }),
    moveSongBy: (song, delta) => { commitLibrary(moveSongBy(library, song.id, delta)) },
    moveSongTo: (song, albumId) => {
      commitLibrary(moveSongToAlbum(library, song.id, albumId))
      showToast(`Moved to ${albumId === null ? 'loose songs' : (library.albums.find((a) => a.id === albumId)?.name ?? 'album')}`)
    },
    deleteSong: (song) => openDialog({
      kind: 'confirm', title: 'Delete song', label: `Delete "${song.title}"?`, confirmLabel: 'Delete', danger: true,
      onSubmit: () => {
        commitLibrary(removeSong(library, song.id))
        if (appState.activeSongId === song.id) appState.activeSongId = null
      },
    }),
    shareSong: (song) => { void share({ kind: 'song', song }, song.title) },
    acceptShared: (destination) => {
      const payload = ui.shared
      if (!payload) return
      if (payload.kind === 'song') {
        const saved = saveImportedSong(library, payload.song, destination)
        commitLibrary(saved.library)
        loadSong(saved.song, saved.albumId)
        ui.shared = null
        ui.tab = 'deck'
        showToast('Song saved')
      } else {
        const saved = saveImportedAlbum(library, payload.album)
        commitLibrary(saved.library)
        appState.activeAlbumId = saved.album.id
        ui.shared = null
        showToast('Album added')
      }
    },
    loadSharedOnly: () => {
      if (ui.shared?.kind !== 'song') return
      const { song } = ui.shared
      appState.activeSongId = null
      setBpm(song.bpm)
      appState.grid = cloneGrid(song.grid)
      appState.meterName = song.meterName ?? null
      if (song.practice) applyPractice(song.practice)
      resetSelection()
      syncClock()
      ui.shared = null
      ui.tab = 'deck'
    },
    dismissShared: () => { ui.shared = null },

    setSound: (sound) => { appState.sound = sound; clock.setSound(sound) },
    setPan: (pan) => { appState.pan = pan; clock.setPan(pan) },
    setVolume: (volume) => { appState.volume = volume; clock.setVolume(volume) },
    toggleWake: () => { appState.wakeLock = !appState.wakeLock; void updateWakeLock() },
    setFlash: (on) => { appState.flash = on },
    setTheme: (theme) => { appState.theme = theme },
    setLargeType: (on) => { appState.largeType = on },
    setLeftHanded: (on) => { appState.leftHanded = on },
    exportJson: async () => {
      const text = backupText()
      try {
        await navigator.clipboard.writeText(text)
        showToast('Backup copied')
      } catch (_) {
        openDialog({ kind: 'text', title: 'Backup', label: 'Select and copy everything below.', value: text, readonly: true, confirmLabel: 'Done', onSubmit: () => {} })
      }
    },
    importJson: () => openDialog({
      kind: 'text', title: 'Import a backup', label: 'Paste Cliknoet backup text. It replaces your library.', value: '', confirmLabel: 'Import', onSubmit: importFromText,
    }),

    closeDialog: () => { ui.dialog = null },
    dismissToast: () => { ui.toast = null },
    dismissBanner: () => { ui.banner = null },
  }

  // The Deck's live bar: edits go through the clock, offer Undo when they overwrite beats, and count as
  // changes to the loaded song. With a selection, click edits copy the earliest selected beat's whole
  // pattern to every selected beat; without one they edit every beat.
  const deck: BarModel = {
    get grid() { return appState.grid },
    get selection() { return selection },
    get focus() { return selection[0] ?? 0 },
    get label() { return view.label },
    get playing() { return appState.running ? { beat: ui.currentBeat, sub: ui.currentSub } : null },
    tapBeat: (index) => {
      if (selection.length > 0) toggleSelect(index)
      else updateGrid(cycleCell(appState.grid, index))
    },
    toggleSelect,
    addBeat: () => { updateGrid(appendBlock(appState.grid)) },
    removeLastBeat: () => {
      updateGrid(removeLastBlock(appState.grid))
      ui.selectedBeats = clampSelection(ui.selectedBeats, appState.grid.length)
    },
    stepClicks: (delta) => {
      editBar(stepClickCount(appState.grid, selection, delta), `Clicks of ${beatsWord(selection)} changed`, scopeClicksDiffer(appState.grid, selection))
      ui.currentSub = 0
    },
    toggleClick: (index) => {
      editBar(toggleClick(appState.grid, selection, index), `Clicks of ${beatsWord(selection)} changed`, scopeClicksDiffer(appState.grid, selection))
    },
  }

  const ctrl: Ctrl = { state: appState, ui, draft, view, act, deck }
  provideCtrl(ctrl)

  /* ---------------- lifecycle ---------------- */
  function handleKeydown(e: KeyboardEvent) {
    const t = e.target as HTMLElement | null
    if (t && (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName))) return
    if (e.metaKey || e.ctrlKey || e.altKey) return
    if (e.key === 'PageDown' || e.key === 'ArrowRight') { e.preventDefault(); act.cue(1) }
    else if (e.key === 'PageUp' || e.key === 'ArrowLeft') { e.preventDefault(); act.cue(-1) }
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
    appState.meterName = initial.meterName
    appState.presets = clonePresets(initial.presets)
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
    appState.autoAdvance = initial.autoAdvance
    appState.countIn = initial.countIn
    appState.theme = initial.theme
    appState.largeType = initial.largeType
    appState.leftHanded = initial.leftHanded
    appState.flash = initial.flash
    resetDraft()
    syncClock()

    // The sync effect below rewrites the URL, so read share params first.
    decodeShareParams(search).then((payload) => {
      if (payload) {
        ui.shared = payload
        ui.tab = 'library'
      }
    })

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility)
      document.removeEventListener('keydown', handleKeydown)
      clearTimeout(toastTimer)
      clearTimeout(appliedTimer)
      clearTimeout(tapClear)
      if (wakeLockSentinel) wakeLockSentinel.release().catch(() => {})
    }
  })

  // Theme, type size and handedness live on <html> so the whole stylesheet can react
  $effect(() => {
    const root = document.documentElement
    root.dataset.theme = appState.theme
    root.dataset.large = appState.largeType ? '1' : '0'
    root.dataset.hand = appState.leftHanded ? 'left' : 'right'
  })

  // URL & LocalStorage sync
  let syncTimer: ReturnType<typeof setTimeout> | undefined
  $effect(() => {
    const url = encodeToUrl({ bpm: appState.bpm, grid: appState.grid })

    // Snapshot synchronously: reads inside the timeout are not tracked by the effect.
    const settings = extractUserSettings(appState)

    clearTimeout(syncTimer)
    syncTimer = setTimeout(() => {
      saveSettings(settings)
      saveLastQuery(url)
      history.replaceState(null, '', url)
    }, 150)
  })

  // Elapsed counters while playing
  $effect(() => {
    appState.elapsedBars = clock.elapsedBars
    if (!appState.running) return

    let raf = 0
    const frame = () => {
      appState.elapsedBars = clock.elapsedBars
      appState.elapsedSec = clock.elapsedSec
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  })
</script>

<div class="app">
  {#if ui.banner}<Banner />{/if}

  <main class="screens">
    {#if ui.tab === 'deck'}
      <DeckScreen />
    {:else if ui.tab === 'practice'}
      <PracticeScreen />
    {:else if ui.tab === 'library'}
      <LibraryScreen />
    {:else}
      <SettingsScreen />
    {/if}
  </main>

  {#if ui.tab !== 'deck'}<PinnedTransport />{/if}
  <TabBar />

  <Toast />
  {#if ui.dialog}
    {#key ui.dialog}<Dialog spec={ui.dialog} onClose={act.closeDialog} />{/key}
  {/if}
  {#if appState.flash && ui.flashTick > 0}
    {#key ui.flashTick}<div class="flash" class:accent={ui.flashAccent} aria-hidden="true"></div>{/key}
  {/if}
</div>

<style>
  .flash {
    position: fixed;
    inset: 0;
    pointer-events: none;
    background: var(--signal);
    opacity: 0;
    animation: flash 0.22s ease-out;
    z-index: 40;
  }
  .flash.accent { background: #fff; animation-name: flash-accent; }
  @keyframes flash { from { opacity: 0.32; } to { opacity: 0; } }
  @keyframes flash-accent { from { opacity: 0.6; } to { opacity: 0; } }
  @media (prefers-reduced-motion: reduce) { .flash { display: none; } }
</style>
