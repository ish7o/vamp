<script lang="ts">
  import { onMount, untrack } from 'svelte'
  import Banner from './lib/Banner.svelte'
  import Tour from './lib/Tour.svelte'
  import WhatsNew from './lib/WhatsNew.svelte'
  import { tourSteps, type TourSnap } from './lib/tour.ts'
  import DeckScreen from './lib/DeckScreen.svelte'
  import PracticeScreen from './lib/PracticeScreen.svelte'
  import LibraryScreen from './lib/LibraryScreen.svelte'
  import SettingsScreen from './lib/SettingsScreen.svelte'
  import Dialog from './lib/Dialog.svelte'
  import PinnedTransport from './lib/PinnedTransport.svelte'
  import TabBar from './lib/TabBar.svelte'
  import { provideCtrl, type Actions, type BarModel, type Ctrl, type DialogSpec, type Ui } from './lib/ctrl.ts'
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
    stepClickCount,
    toggleClick,
    toggleInSelection,
  } from './domain/beatGrid.ts'
  import { clampBpm, italianMark } from './domain/bpm.ts'
  import { rampGoal } from './domain/tempoRamp.ts'
  import type { Practice } from './domain/practice.ts'
  import { clonePractice } from './domain/practice.ts'
  import type { MeterPreset } from './domain/timeSignatures.ts'
  import {
    DEFAULT_PRESETS,
    cleanPresetName,
    clonePresets,
    meterLabel,
    movePreset,
    presetByName,
    presetNameProblem,
    removePreset,
    upsertPreset,
  } from './domain/timeSignatures.ts'
  import type { Album, Library, MergePlan, MergeResult, Song } from './domain/library.ts'
  import {
    MAX_ALBUMS,
    MAX_SONGS_PER_LIST,
    addAlbum,
    addSong,
    adjacentSong,
    findSong,
    hasRoomForAlbum,
    isDeckModified,
    isListFull,
    mergeLibrary,
    moveAlbumToIndex,
    moveSongToAlbum,
    moveSongToIndex,
    newId,
    removeAlbum,
    removeSong,
    renameAlbum,
    renameSong,
    MAX_NOTES_LENGTH,
    saveImportedAlbum,
    saveImportedSong,
    songsIn,
    updateSong,
  } from './domain/library.ts'
  import { encodeToUrl } from './storage/url.ts'
  import { decodeShareHash, encodeShareLink, type ShareProblem, type SharedPayload } from './storage/share.ts'
  import { type BackupData, fileText, readImport } from './storage/backup.ts'
  import { APP_VERSION, isNewerVersion } from './storage/format.ts'
  import {
    type LoadIssue,
    type UserSettings,
    clearRescue,
    extractUserSettings,
    getLoadIssues,
    isFirstVisit,
    isStandalone,
    loadHoldLearned,
    loadLastSeenVersion,
    loadLibrary,
    loadTour,
    reloadLibrary,
    rescue,
    rescuedText,
    resolveInitialSettings,
    saveHoldLearned,
    saveLastQuery,
    saveLastSeenVersion,
    saveLibrary,
    saveSettings,
    saveTour,
    STORAGE_KEYS,
  } from './storage/persistence.ts'

  let appState: AppState = $state(DEFAULT_STATE)
  let library: Library = $state(loadLibrary())
  let rescued = $state(rescuedText() !== null)

  /** One banner for whatever went wrong loading saved data; a newer version matters most. */
  function loadIssueBanner(issues: LoadIssue[]): string | null {
    if (issues.some((i) => i.problem === 'newer')) {
      return 'Your data was saved by a newer version. Reload to update; changes made here are not saved.'
    }
    const unreadable = issues.filter((i) => i.problem === 'unreadable').map((i) => i.kind)
    if (unreadable.length > 0) {
      return `Your saved ${unreadable.join(' and ')} couldn't be read. A copy was kept in Settings, Backup.`
    }
    if (issues.some((i) => i.problem === 'trimmed')) {
      return 'Some songs couldn\'t be loaded. A copy of the full library was kept in Settings, Backup.'
    }
    return null
  }

  // Audio problems clear themselves once audio runs; other banners stay until dismissed.
  let audioText: string | null = null
  function audioBanner(text: string | null) {
    if (text === null && ui.banner !== audioText) return
    audioText = text
    ui.banner = text
  }

  // Storage full or blocked: say so when saving starts failing, and clear it once every save works
  // again. Dismissed, it stays hidden until saving recovers and fails again.
  const SAVE_FAILED = 'Changes can\'t be saved on this device: storage is full or turned off. Copy a backup in Settings to keep them.'
  const saveFailing = new Set<'settings' | 'library'>()
  function noteSave(kind: 'settings' | 'library', ok: boolean) {
    const was = saveFailing.size > 0
    if (ok) saveFailing.delete(kind)
    else saveFailing.add(kind)
    if (!was && saveFailing.size > 0) ui.banner = SAVE_FAILED
    else if (was && saveFailing.size === 0 && ui.banner === SAVE_FAILED) ui.banner = null
  }
  // A deployed build newer than this one: checked on start, when the tab comes back, and every 30 minutes.
  // The banner shows only while stopped; dismissing it hides it until the next start.
  const UPDATE_CHECK_MS = 30 * 60 * 1000
  let updateDismissed = false
  async function checkForUpdate() {
    if (!import.meta.env.PROD || updateDismissed) return
    try {
      const res = await fetch('/version.json', { cache: 'no-store' })
      if (!res.ok) return
      const { version } = (await res.json()) as { version?: unknown }
      if (typeof version === 'string' && isNewerVersion(version, APP_VERSION) && !updateDismissed) {
        ui.update = { text: `Version ${version} is ready.`, reload: true }
      }
    } catch {
      // Offline or not deployed: try again later.
    }
  }
  function dismissUpdate() {
    if (ui.update?.reload) updateDismissed = true
    ui.update = null
  }

  // After an update, say so once, with a way to What's new. A first visit just records the version.
  function noteVersionSeen() {
    const seen = loadLastSeenVersion()
    if (seen === APP_VERSION) return
    saveLastSeenVersion(APP_VERSION)
    if (seen === null || !isNewerVersion(APP_VERSION, seen)) return
    ui.update = { text: `Updated to ${APP_VERSION}.`, reload: false }
  }

  // The Deck tempo when a ramp run started; stopping returns to it.
  let rampFromBpm: number | null = $state(null)
  // The fastest tempo that run reached (a back-and-forth ramp turns around, so the tempo at Stop can be lower).
  let rampPeakBpm = 0
  let noticeTimer: ReturnType<typeof setTimeout> | undefined

  const ui: Ui = $state({
    tab: 'deck',
    selectedBeats: [],
    holdLearned: loadHoldLearned(),
    libraryAlbum: false,
    currentBeat: -1,
    currentSub: -1,
    ladderClicks: null,
    bestOffer: null,
    countingIn: false,
    rampBack: false,
    flashTick: 0,
    flashAccent: false,
    notice: null,
    banner: null,
    update: null,
    dialog: null,
    whatsNew: false,
    importing: null,
    shared: null,
    tapBpm: null,
    tour: null,
  })

  let ctx: AudioContext | null = null
  const clock = new MetronomeClock()
  let audioSessionSet = false
  let wakeLockSentinel: WakeLockSentinel | null = null

  // Chromium's install prompt, kept from `beforeinstallprompt` until the user asks for it. Not
  // cancelled, so the browser can still offer its own install banner.
  type InstallPromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> }
  let installPrompt: InstallPromptEvent | null = $state(null)
  let installed = $state(isStandalone())
  // iOS has no install prompt; iPadOS reports itself as a Mac with touch.
  const isIos = typeof navigator !== 'undefined'
    && (/iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1))
  function handleInstallPrompt(e: Event) {
    installPrompt = e as InstallPromptEvent
  }
  function handleInstalled() {
    installed = true
    installPrompt = null
  }

  /* ---------------- derived ---------------- */
  // Empty = no selection: click edits apply to every beat. Beats the bar no longer has drop out.
  const selection = $derived(clampSelection(ui.selectedBeats, appState.grid.length))
  const activeRef = $derived(appState.activeSongId ? findSong(library, appState.activeSongId) : null)
  // The cue walks the loaded song's container; before any song is loaded, the browsed album.
  const offeredSong = $derived(ui.bestOffer ? (findSong(library, ui.bestOffer.songId)?.song ?? null) : null)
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
      ? isDeckModified({ bpm: rampFromBpm ?? appState.bpm, grid: appState.grid, practice: currentPractice() }, activeRef.song)
      : false,
  )

  const status = $derived.by(() => {
    if (!appState.running) return { barNumber: null, remaining: null, ramp: null, rampProgress: null, stopLeft: null }
    const d = appState.duration
    let remaining: string | null = null
    let stopLeft: number | null = null
    if (d.active) {
      if (d.unit === 'bars') {
        const left = Math.max(0, d.value - appState.elapsedBars)
        remaining = `${left} bar${left === 1 ? '' : 's'} left`
        stopLeft = left / d.value
      } else {
        const total = d.value * (d.unit === 'min' ? 60 : 1)
        const left = Math.max(0, Math.ceil(total - appState.elapsedSec))
        remaining = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')} left`
        stopLeft = Math.max(0, total - appState.elapsedSec) / total
      }
      // nothing has been used during the count-in
      if (ui.countingIn) { remaining = null; stopLeft = 1 }
    }
    const r = appState.ramp
    const from = rampFromBpm ?? appState.bpm
    const goal = rampGoal(r)
    const end = ui.rampBack ? from : goal
    let ramp: string | null = null
    if (r.active) {
      if (appState.bpm === end) ramp = `At ${end} BPM`
      else if (r.toMax) ramp = `${appState.bpm} BPM, no limit`
      else ramp = `${appState.bpm} ${ui.rampBack ? 'back to' : 'to'} ${end} BPM`
    }
    return {
      barNumber: ui.countingIn ? null : appState.elapsedBars + 1,
      remaining,
      ramp,
      rampProgress: r.active ? (goal === from ? 1 : Math.max(0, Math.min(1, (appState.bpm - from) / (goal - from)))) : null,
      stopLeft,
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
    get rampStartBpm() { return rampFromBpm ?? appState.bpm },
    get install() { return installed ? 'none' : installPrompt ? 'prompt' : isIos ? 'ios' : 'none' },
    get rescued() { return rescued },
  }

  /* ---------------- overlays ---------------- */
  function notify(key: string, text: string) {
    ui.notice = { key, text }
    clearTimeout(noticeTimer)
    noticeTimer = setTimeout(() => { ui.notice = null }, 3000)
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
        audioBanner('This browser cannot play audio.')
        return
      }
      ctx = new AC()
      ctx.onstatechange = () => {
        if (ctx?.state === 'running') audioBanner(null)
        else if (appState.running) audioBanner('Audio was stopped by the browser. Tap Play to resume.')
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
    clock.setRamp(appState.ramp)
    clock.setMute(appState.mute)
    clock.setLadder(appState.ladder)
    clock.setDuration(appState.duration)
    clock.setCountIn(appState.countIn)
  }

  clock.callbacks.onBeat = (beatIndex: number, subIndex: number, barIndex: number, _state: unknown, ladder: number | null) => {
    ui.currentBeat = beatIndex
    ui.currentSub = subIndex
    ui.ladderClicks = ladder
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
    rampPeakBpm = Math.max(rampPeakBpm, bpm)
    ui.rampBack = clock.rampBack
  }

  // After a ramp run on an unchanged loaded song: offer the fastest tempo it reached when that beats the song's best.
  function offerBest(from: number) {
    const song = activeRef?.song
    if (!song || !appState.offerBest || ui.tour !== null || rampPeakBpm <= from) return
    if (JSON.stringify(appState.grid) !== JSON.stringify(song.grid)) return
    if (rampPeakBpm > (song.bestBpm ?? 0)) ui.bestOffer = { songId: song.id, bpm: rampPeakBpm }
  }

  clock.callbacks.onStop = () => {
    appState.running = false
    if (rampFromBpm !== null) {
      offerBest(rampFromBpm)
      setBpm(rampFromBpm)
      rampFromBpm = null
    }
    ui.currentBeat = -1
    ui.currentSub = -1
    ui.ladderClicks = null
    ui.countingIn = false
    ui.rampBack = false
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
      audioBanner('Audio is blocked by the browser. Tap Play again.')
      return
    }
    audioBanner(null)
    if (appState.running) {
      clock.stop()
    } else {
      rampFromBpm = appState.ramp.active ? appState.bpm : null
      rampPeakBpm = appState.bpm
      ui.bestOffer = null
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
    updateGrid(cloneGrid(preset.grid))
    appState.meterName = preset.name
    resetSelection()
  }

  /* ---------------- the Deck tour ---------------- */
  // A sandbox: the user works the real Deck, ending puts the tempo and bar back, and nothing is saved meanwhile.
  let tourRestore: { bpm: number; grid: Grid; meterName: string | null } | null = null
  let tourFrom: TourSnap | null = null

  function tourSnap(): TourSnap {
    return {
      bpm: appState.bpm,
      grid: appState.grid,
      selection,
      focus: selection[0] ?? 0,
      label: view.label,
      presetNames: appState.presets.map((p) => p.name),
      running: appState.running,
    }
  }

  function enterTourStep(i: number) {
    const step = tourSteps(appState.presets.length)[i]
    if (!step) { endTour(); return }
    if (step.clearSelection) resetSelection()
    tourFrom = tourSnap()
    ui.tour = i
  }

  function startTour() {
    if (appState.running) clock.stop()
    ui.dialog = null
    ui.tab = 'deck'
    resetSelection()
    tourRestore = { bpm: appState.bpm, grid: cloneGrid(appState.grid), meterName: appState.meterName }
    enterTourStep(0)
  }

  function endTour() {
    if (ui.tour === null) return
    if (appState.running) clock.stop()
    if (tourRestore) {
      setBpm(tourRestore.bpm)
      updateGrid(tourRestore.grid)
      appState.meterName = tourRestore.meterName
    }
    tourRestore = null
    tourFrom = null
    resetSelection()
    ui.tour = null
    saveTour('done')
  }

  // Move on once the user has done what the current step asks.
  $effect(() => {
    const at = ui.tour
    if (at === null || !tourFrom) return
    const step = tourSteps(appState.presets.length)[at]
    if (step?.done(tourSnap(), tourFrom)) untrack(() => enterTourStep(at + 1))
  })

  /* ---------------- presets (Settings) ---------------- */
  function setPresets(next: MeterPreset[]) {
    appState.presets = next
    if (appState.meterName && !presetByName(appState.meterName, next)) appState.meterName = null
  }

  function savePreset(index: number | null, preset: MeterPreset) {
    if (presetNameProblem(preset.name, appState.presets, index)) return
    const old = index === null ? null : appState.presets[index]
    const next = upsertPreset(appState.presets, index, preset)
    // A renamed preset keeps labelling the bar it was labelling
    const name = cleanPresetName(preset.name)
    if (old && appState.meterName === old.name) appState.meterName = name
    setPresets(next)
  }

  /* ---------------- library ---------------- */
  function commitLibrary(next: Library) {
    library = next
    noteSave('library', saveLibrary(library))
  }

  function practiceOf(s: { ramp: AppState['ramp']; mute: AppState['mute']; ladder: AppState['ladder']; duration: AppState['duration']; autoAdvance: boolean }): Practice {
    return clonePractice({ ramp: s.ramp, mute: s.mute, ladder: s.ladder, duration: s.duration, autoAdvance: s.autoAdvance })
  }
  function currentPractice(): Practice {
    return practiceOf(appState)
  }

  function applyPractice(p: Practice) {
    appState.ramp = { ...p.ramp }
    appState.mute = { ...p.mute }
    appState.ladder = { ...p.ladder }
    appState.duration = { ...p.duration }
    appState.autoAdvance = p.autoAdvance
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

  // Shown on every screen; the Deck has no room for an inline notice.
  const LIST_FULL = `That list is full (${MAX_SONGS_PER_LIST} songs). Move or delete a song first.`
  const ALBUMS_FULL = `You have the most albums there can be (${MAX_ALBUMS}). Delete one first.`

  function createSong(title: string) {
    if (!title.trim()) return
    if (isListFull(library, appState.activeAlbumId)) { ui.banner = LIST_FULL; return }
    const song = ownedSong(title)
    commitLibrary(addSong(library, appState.activeAlbumId, song))
    appState.activeSongId = song.id
  }

  /** `key` names the button the result shows under. */
  async function share(payload: SharedPayload, title: string, key: string) {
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
      notify(key, 'Link copied')
    } catch (_) {
      openDialog({ kind: 'text', title: 'Share link', label: 'Select and copy this link.', value: url, readonly: true, confirmLabel: 'Done', onSubmit: () => {} })
    }
  }

  /* ---------------- JSON backup ---------------- */
  function backupText(): string {
    return fileText('backup', { settings: extractUserSettings(appState), library })
  }

  /** Everything saved settings hold, at start and when a backup is restored. */
  function applySettings(s: UserSettings) {
    appState.bpm = s.bpm
    appState.grid = s.grid.length > 0 ? cloneGrid(s.grid) : createGrid(4)
    appState.meterName = s.meterName
    appState.presets = clonePresets(s.presets)
    appState.sound = s.sound
    appState.volume = s.volume
    appState.wakeLock = s.wakeLock
    appState.activeAlbumId = s.activeAlbumId
    appState.activeSongId = s.activeSongId
    normalizeSelection()
    appState.ramp = { ...s.ramp }
    appState.mute = { ...s.mute }
    appState.ladder = { ...s.ladder }
    appState.duration = { ...s.duration }
    appState.autoAdvance = s.autoAdvance
    appState.countIn = s.countIn
    appState.theme = s.theme
    appState.palette = s.palette
    appState.largeType = s.largeType
    appState.leftHanded = s.leftHanded
    appState.flash = s.flash
    appState.offerBest = s.offerBest
    syncClock()
  }

  const SHARE_PROBLEMS: Record<ShareProblem, string> = {
    corrupt: 'This share link is broken or incomplete. Ask for a new one.',
    'too-large': 'This share link is too large to open.',
    newer: 'This share link was made with a newer version. Reload to update, then open it again.',
    unsupported: 'This browser can\'t open compressed share links. Try a current browser.',
  }

  /** Show a `#s=` link's song or album in the Library inbox; false when there was no link. */
  async function openShareLink(hash: string): Promise<boolean> {
    const result = await decodeShareHash(hash)
    if (!result) return false
    if (result.ok) {
      ui.shared = result.payload
      ui.tab = 'library'
    } else {
      ui.banner = SHARE_PROBLEMS[result.reason]
    }
    return true
  }

  function restoreBackup(data: BackupData) {
    // The current data is kept aside first, so a wrong import can be undone by hand.
    rescue('import', 'replaced by an imported backup', backupText())
    rescued = true
    commitLibrary(data.library)
    applySettings(data.settings)
    resetSelection()
    notify('backup', 'Backup imported. Your previous data is kept below.')
  }

  function importFromText(text: string) {
    const result = readImport(text)
    if (!result.ok) {
      notify('backup', result.reason === 'newer'
        ? 'That backup was made with a newer version. Reload to update, then import again.'
        : result.reason === 'corrupt' ? 'That backup is damaged and can\'t be imported.' : 'That isn\'t a backup or a share link.')
      return
    }
    if (result.kind === 'link') { void openShareLink(result.hash); return }
    if (result.kind === 'song') { ui.shared = { kind: 'song', song: result.song }; ui.tab = 'library'; return }
    if (result.kind === 'album') { ui.shared = { kind: 'album', album: result.album }; ui.tab = 'library'; return }
    // A full backup opens the Import panel in Settings → Backup: pick what to add, or replace everything.
    ui.importing = result.data
    ui.tab = 'settings'
  }

  function replaceWithImport() {
    const data = ui.importing
    if (!data) return
    const songs = data.library.songs.length + data.library.albums.reduce((n, a) => n + a.songs.length, 0)
    openDialog({
      kind: 'confirm', title: 'Restore this backup?',
      label: `Your library and settings are replaced by the backup (${plural(data.library.albums.length, 'album')}, ${plural(songs, 'song')}). Your current data is kept in Settings, Backup until you discard it.`,
      confirmLabel: 'Restore', danger: true,
      onSubmit: () => { ui.importing = null; restoreBackup(data) },
    })
  }

  function mergeImport(plan: MergePlan) {
    const data = ui.importing
    if (!data) return
    const result = mergeLibrary(library, data.library, plan)
    // Replacing an album drops its songs: keep the library as it was, as a full restore does.
    if (result.replaced > 0) {
      rescue('import', 'albums replaced by an imported backup', backupText())
      rescued = true
    }
    commitLibrary(result.library)
    normalizeSelection()
    ui.importing = null
    notify('backup', mergeNotice(result))
  }

  function mergeNotice(r: MergeResult): string {
    const parts: string[] = []
    if (r.albums > 0) parts.push(plural(r.albums, 'album'))
    if (r.replaced > 0) parts.push(`${plural(r.replaced, 'album')} replaced`)
    const lines = [parts.length || r.songs > 0 ? `Added ${[...parts, plural(r.songs, 'song')].join(', ')}.` : 'Nothing new to add.']
    if (r.skipped > 0) lines.push(`${plural(r.skipped, 'song')} ${r.skipped === 1 ? 'was' : 'were'} already here.`)
    if (r.leftOut > 0) lines.push(`${r.leftOut} didn't fit: a list is full.`)
    if (r.replaced > 0) lines.push('Your previous data is kept below.')
    return lines.join(' ')
  }

  const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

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
    deletePreset: (index, onDeleted) => {
      const p = appState.presets[index]
      if (!p) return
      openDialog({
        kind: 'confirm', title: 'Delete preset', label: `Delete "${p.name}"?`, confirmLabel: 'Delete', danger: true,
        onSubmit: () => {
          setPresets(removePreset(appState.presets, index))
          onDeleted?.()
        },
      })
    },
    movePreset: (from, to) => { setPresets(movePreset(appState.presets, from, to)) },
    resetPresets: () => {
      openDialog({
        kind: 'confirm',
        title: 'Restore default presets?',
        label: 'Your presets are replaced by 4/4, 3/4, 2/4, 5/4, 6/8, 7/8, 9/8 and 12/8.',
        confirmLabel: 'Restore',
        danger: true,
        onSubmit: () => setPresets(clonePresets(DEFAULT_PRESETS)),
      })
    },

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
    newAlbum: () => {
      if (!hasRoomForAlbum(library)) { ui.banner = ALBUMS_FULL; return }
      openDialog({
        kind: 'name', title: 'New album', label: 'Album name', value: '', confirmLabel: 'Create',
        onSubmit: (name) => {
          const clean = name.trim().toUpperCase().slice(0, 60)
          if (!clean) return
          const album: Album = { id: newId('album'), name: clean, songs: [] }
          commitLibrary(addAlbum(library, album))
          appState.activeAlbumId = album.id
          ui.libraryAlbum = true
        },
      })
    },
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
    shareAlbum: (album) => { void share({ kind: 'album', album }, album.name, `share:${album.id}`) },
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
    },
    saveBestOffer: () => {
      const offer = ui.bestOffer
      ui.bestOffer = null
      const found = offer ? findSong(library, offer.songId) : null
      if (offer && found && offer.bpm > (found.song.bestBpm ?? 0)) commitLibrary(updateSong(library, offer.songId, { bestBpm: offer.bpm }))
    },
    dismissBestOffer: () => { ui.bestOffer = null },
    setSongBest: (song, bpm) => commitLibrary(updateSong(library, song.id, { bestBpm: bpm === null ? undefined : clampBpm(bpm) })),
    setSongNotes: (song, text) => {
      const notes = text.trim() ? text.slice(0, MAX_NOTES_LENGTH) : undefined
      if (notes !== song.notes) commitLibrary(updateSong(library, song.id, { notes }))
    },
    revertSong: () => { if (activeRef) loadSong(activeRef.song, activeRef.albumId) },
    unloadSong: () => {
      if (!activeRef) return
      const albumId = activeRef.albumId
      appState.activeSongId = null
      // The cue keeps walking the same album; auto-advance means nothing without a song.
      appState.activeAlbumId = albumId
      appState.autoAdvance = false
    },
    renameSong: (song) => openDialog({
      kind: 'name', title: 'Rename song', label: 'Song title', value: song.title, confirmLabel: 'Rename',
      onSubmit: (title) => { if (title.trim()) commitLibrary(renameSong(library, song.id, title.trim().toUpperCase())) },
    }),
    moveSong: (song, index) => { commitLibrary(moveSongToIndex(library, song.id, index)) },
    moveAlbum: (album, index) => { commitLibrary(moveAlbumToIndex(library, album.id, index)) },
    moveSongTo: (song, albumId) => {
      if (isListFull(library, albumId)) { ui.banner = LIST_FULL; return }
      commitLibrary(moveSongToAlbum(library, song.id, albumId))
    },
    deleteSong: (song) => openDialog({
      kind: 'confirm', title: 'Delete song', label: `Delete "${song.title}"?`, confirmLabel: 'Delete', danger: true,
      onSubmit: () => {
        commitLibrary(removeSong(library, song.id))
        if (appState.activeSongId === song.id) appState.activeSongId = null
      },
    }),
    shareSong: (song) => { void share({ kind: 'song', song }, song.title, `share:${song.id}`) },
    acceptShared: (destination) => {
      const payload = ui.shared
      if (!payload) return
      if (payload.kind === 'song') {
        const saved = saveImportedSong(library, payload.song, destination)
        if (!saved) { ui.banner = destination.kind === 'new-album' ? ALBUMS_FULL : LIST_FULL; return }
        commitLibrary(saved.library)
        loadSong(saved.song, saved.albumId)
        ui.shared = null
        ui.tab = 'deck'
      } else {
        const saved = saveImportedAlbum(library, payload.album)
        if (!saved) { ui.banner = ALBUMS_FULL; return }
        commitLibrary(saved.library)
        appState.activeAlbumId = saved.album.id
        ui.shared = null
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
    setVolume: (volume) => { appState.volume = volume; clock.setVolume(volume) },
    toggleWake: () => { appState.wakeLock = !appState.wakeLock; void updateWakeLock() },
    setFlash: (on) => { appState.flash = on },
    setOfferBest: (on) => { appState.offerBest = on },
    setTheme: (theme) => { appState.theme = theme },
    setPalette: (palette) => {
      appState.palette = palette
      if (palette !== 'original') appState.theme = 'dark'
    },
    setLargeType: (on) => { appState.largeType = on },
    setLeftHanded: (on) => { appState.leftHanded = on },
    exportJson: async () => {
      const text = backupText()
      try {
        await navigator.clipboard.writeText(text)
        notify('backup', 'Backup copied')
      } catch (_) {
        openDialog({ kind: 'text', title: 'Backup', label: 'Select and copy everything below.', value: text, readonly: true, confirmLabel: 'Done', onSubmit: () => {} })
      }
    },
    copyRescued: async () => {
      const text = rescuedText()
      if (!text) { rescued = false; return }
      try {
        await navigator.clipboard.writeText(text)
        notify('rescue', 'Rescued data copied')
      } catch (_) {
        openDialog({ kind: 'text', title: 'Rescued data', label: 'Select and copy everything below.', value: text, readonly: true, confirmLabel: 'Done', onSubmit: () => {} })
      }
    },
    discardRescued: () => openDialog({
      kind: 'confirm', title: 'Discard rescued data', label: 'Delete the data kept aside on this device? Copy it first if you might need it.',
      confirmLabel: 'Discard', danger: true,
      onSubmit: () => { clearRescue(); rescued = false },
    }),
    mergeImport,
    replaceWithImport,
    cancelImport: () => { ui.importing = null },
    importJson: () => openDialog({
      kind: 'text', title: 'Import', label: 'Paste a backup, a song or album file, or a share link.', value: '', confirmLabel: 'Import', onSubmit: importFromText,
    }),

    install: async () => {
      const prompt = installPrompt
      if (!prompt) return
      // A prompt can only be shown once.
      installPrompt = null
      await prompt.prompt()
      if ((await prompt.userChoice).outcome === 'accepted') installed = true
    },

    startTour,
    endTour,

    closeDialog: () => { ui.dialog = null },
    dismissBanner: () => { ui.banner = null },
  }

  // The Deck's live bar: edits go through the clock and count as changes to the loaded song. With a selection, click edits copy the earliest selected beat's whole
  // pattern to every selected beat; without one they edit every beat.
  const deck: BarModel = {
    get grid() { return appState.grid },
    get selection() { return selection },
    get focus() { return selection[0] ?? 0 },
    get label() { return view.label },
    get playing() { return appState.running ? { beat: ui.currentBeat, sub: ui.currentSub } : null },
    get ladderClicks() { return appState.running ? ui.ladderClicks : null },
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
      updateGrid(stepClickCount(appState.grid, selection, delta))
      ui.currentSub = 0
    },
    toggleClick: (index) => {
      updateGrid(toggleClick(appState.grid, selection, index))
    },
  }

  const ctrl: Ctrl = { state: appState, ui, view, act, deck }
  provideCtrl(ctrl)

  /* ---------------- lifecycle ---------------- */
  // No app-wide shortcuts: only Escape, to leave the tour.
  function handleKeydown(e: KeyboardEvent) {
    if (ui.tour === null || e.key !== 'Escape') return
    const t = e.target as HTMLElement | null
    if (t && (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName))) return
    if (e.metaKey || e.ctrlKey || e.altKey) return
    e.preventDefault()
    endTour()
  }

  function handleVisibility() {
    // Closing the tab or swiping the app away hides it first: save what the debounce still holds.
    if (document.hidden) flushSync()
    else {
      clock.resume()
      if (appState.wakeLock) updateWakeLock()
      void checkForUpdate()
    }
  }

  // Another tab saved the library: take it over, so this tab's next edit doesn't save over it.
  // (The event only reaches the other tabs, never the one that saved.)
  function handleStorage(e: StorageEvent) {
    if (e.key !== STORAGE_KEYS.library) return
    const next = reloadLibrary()
    if (next.library) library = next.library
    else if (next.newer) ui.banner = loadIssueBanner([{ kind: 'library', problem: 'newer' }])
  }

  onMount(() => {
    const search = location.search
    window.addEventListener('storage', handleStorage)
    window.addEventListener('pagehide', flushSync)
    document.addEventListener('visibilitychange', handleVisibility)
    document.addEventListener('keydown', handleKeydown)
    window.addEventListener('beforeinstallprompt', handleInstallPrompt)
    window.addEventListener('appinstalled', handleInstalled)
    // Before anything is saved (resolveInitialSettings saves on a first visit, noteVersionSeen records
    // the version). The tour then stays pending until Skip or Done.
    if (isFirstVisit() && loadTour() === null) saveTour('pending')
    applySettings(resolveInitialSettings(search))
    ui.banner = loadIssueBanner(getLoadIssues())
    rescued = rescuedText() !== null
    noteVersionSeen()
    void checkForUpdate()
    const updateTimer = setInterval(checkForUpdate, UPDATE_CHECK_MS)

    // The sync effect below rewrites the URL (dropping the fragment), so read the share link first.
    // A shared song or album wins over the tour, which then waits for the next visit.
    void openShareLink(location.hash).then((opened) => {
      if (!opened && loadTour() === 'pending') startTour()
    })

    return () => {
      window.removeEventListener('storage', handleStorage)
      window.removeEventListener('pagehide', flushSync)
      document.removeEventListener('visibilitychange', handleVisibility)
      document.removeEventListener('keydown', handleKeydown)
      window.removeEventListener('beforeinstallprompt', handleInstallPrompt)
      window.removeEventListener('appinstalled', handleInstalled)
      clearTimeout(noticeTimer)
      clearTimeout(tapClear)
      clearInterval(updateTimer)
      if (wakeLockSentinel) wakeLockSentinel.release().catch(() => {})
    }
  })

  // Theme, palette, type size and handedness live on <html> so the whole stylesheet can react
  $effect(() => {
    const root = document.documentElement
    root.dataset.theme = appState.theme
    root.dataset.palette = appState.palette
    root.dataset.large = appState.largeType ? '1' : '0'
    root.dataset.hand = appState.leftHanded ? 'left' : 'right'
    // the phone's status bar takes a Wada palette's ground; the original keeps the colour in index.html
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
    if (meta) {
      meta.dataset.original ??= meta.content
      meta.content = appState.palette === 'original'
        ? meta.dataset.original
        : getComputedStyle(root).getPropertyValue('--bg').trim() || meta.dataset.original
    }
  })

  // URL & LocalStorage sync
  let syncTimer: ReturnType<typeof setTimeout> | undefined
  // The write still waiting for the debounce; flushed at once when the page is hidden or closed.
  let pendingSync: (() => void) | null = null
  function flushSync() {
    clearTimeout(syncTimer)
    const run = pendingSync
    pendingSync = null
    run?.()
  }
  $effect(() => {
    // The tour's edits are thrown away when it ends; this runs again then and saves the restored Deck.
    if (ui.tour !== null) return
    const url = encodeToUrl({ bpm: appState.bpm, grid: appState.grid })

    // Snapshot synchronously: reads inside the timeout are not tracked by the effect.
    const settings = extractUserSettings(appState)

    clearTimeout(syncTimer)
    pendingSync = () => {
      noteSave('settings', saveSettings(settings))
      saveLastQuery(url)
      history.replaceState(null, '', url)
    }
    syncTimer = setTimeout(flushSync, 150)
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
  {#if ui.banner}<Banner text={ui.banner} tone="warn" onDismiss={act.dismissBanner} />{/if}
  {#if ui.update && !appState.running}
    <Banner
      text={ui.update.text}
      tone="info"
      action={ui.update.reload
        ? { label: 'Reload', run: () => location.reload() }
        : { label: "What's new", run: () => { ui.whatsNew = true; dismissUpdate() } }}
      onDismiss={dismissUpdate}
    />
  {/if}

  {#if offeredSong && ui.bestOffer && !appState.running}
    <Banner
      text="Reached {ui.bestOffer.bpm} BPM on {offeredSong.title}. Save as its best?"
      tone="info"
      action={{ label: 'Save', run: act.saveBestOffer }}
      onDismiss={act.dismissBestOffer}
    />
  {/if}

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

  {#if ui.dialog}
    {#key ui.dialog}<Dialog spec={ui.dialog} onClose={act.closeDialog} />{/key}
  {/if}
  {#if ui.whatsNew}<WhatsNew onClose={() => (ui.whatsNew = false)} />{/if}
  {#if ui.tour !== null}<Tour />{/if}
  {#if appState.flash && ui.flashTick > 0}
    {#key ui.flashTick}<div class="flash" class:accent={ui.flashAccent} aria-hidden="true"></div>{/key}
  {/if}
</div>

<style>
  .flash {
    position: fixed;
    inset: 0;
    pointer-events: none;
    background: var(--run);
    opacity: 0;
    animation: flash 0.22s ease-out;
    z-index: 40;
  }
  .flash.accent { background: #fff; animation-name: flash-accent; }
  @keyframes flash { from { opacity: 0.32; } to { opacity: 0; } }
  @keyframes flash-accent { from { opacity: 0.6; } to { opacity: 0; } }
  @media (prefers-reduced-motion: reduce) { .flash { display: none; } }
</style>
