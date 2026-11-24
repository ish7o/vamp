<script lang="ts">
  import { flip } from 'svelte/animate'
  import { slide } from 'svelte/transition'
  import changelogText from '../../CHANGELOG.md?raw'
  import { UNRELEASED, parseChangelog, type Release } from '../domain/changelog.ts'
  import { SOUNDS } from '../domain/sounds.ts'
  import type { Palette, Theme } from '../domain/state.ts'
  import { MAX_PRESETS, PRESET_NAME_MAX, barSummary, cleanPresetName, type MeterPreset } from '../domain/timeSignatures.ts'
  import { APP_BUILD, APP_VERSION } from '../storage/format.ts'
  import { loadSettingsOpen, saveSettingsOpen } from '../storage/persistence.ts'
  import Notice from './Notice.svelte'
  import PracticeSection from './PracticeSection.svelte'
  import PresetEditor from './PresetEditor.svelte'
  import { motionMs } from './motion.ts'
  import { useCtrl } from './ctrl.ts'
  const ctrl = useCtrl()

  // Which preset is open in the editor: its index, 'new', or none. One at a time.
  let editing = $state<number | 'new' | null>(null)
  const full = $derived(ctrl.state.presets.length >= MAX_PRESETS)

  let opened = $state(loadSettingsOpen())
  function setOpen(id: string, open: boolean) {
    opened = open ? [...opened, id] : opened.filter((o) => o !== id)
    saveSettingsOpen(opened)
    if (!open) editing = null
  }
  const presetsSummary = $derived(
    ctrl.state.presets.length === 0 ? 'No presets' : ctrl.state.presets.map((p) => p.name).join(' · '),
  )

  // A new preset starts from the Deck's bar, named after its label when that name is free.
  function newStart(): MeterPreset {
    const label = cleanPresetName(ctrl.view.label)
    const taken = ctrl.state.presets.some((p) => p.name === label)
    return { name: taken || label.length > PRESET_NAME_MAX ? '' : label, grid: ctrl.state.grid }
  }

  // Once the editor has slid open, scroll its preset row and the editor to the middle of the screen; when
  // they are taller than the screen, put the row's top just below the screen's top instead.
  const REVEAL_MARGIN = 12
  // Measured a frame after the slide ends: the click tiles may still reflow to the editor's width.
  function reveal(e: Event) {
    const editor = e.currentTarget as HTMLElement
    requestAnimationFrame(() => requestAnimationFrame(() => centre(editor)))
  }
  function centre(editor: HTMLElement) {
    const screen = editor.closest<HTMLElement>('.screen')
    if (!screen || !editor.isConnected) return
    const prev = editor.previousElementSibling
    const from = prev?.classList.contains('prow') ? prev : editor
    const view = screen.getBoundingClientRect()
    const top = from.getBoundingClientRect().top
    const height = editor.getBoundingClientRect().bottom - top
    const offset = height + 2 * REVEAL_MARGIN <= view.height ? (view.height - height) / 2 : REVEAL_MARGIN
    screen.scrollTo({ top: screen.scrollTop + top - view.top - offset, behavior: motionMs(1) ? 'smooth' : 'auto' })
  }

  // Unreleased notes are for development builds only.
  const releases = parseChangelog(changelogText).filter((r) => !import.meta.env.PROD || r.version !== UNRELEASED)
  const releaseTitle = (r: Release) => (r.date ? `${r.version} · ${r.date}` : r.version)

  const THEMES: { id: Theme; label: string }[] = [
    { id: 'dark', label: 'Dark' },
    { id: 'light', label: 'Light' },
    { id: 'auto', label: 'Match system' },
  ]
  // Each palette's tempo, bar and run colours, as in app.css, so the chips show them whichever is on.
  const PALETTE_CHIPS: { id: Palette; label: string; colors: string[] }[] = [
    { id: 'original', label: 'Original', colors: ['#f59e0b', '#f59e0b', '#f59e0b'] },
    { id: 'stage', label: 'Stage', colors: ['#faac3d', '#26bfaa', '#f3734f'] },
    { id: 'pop', label: 'Pop', colors: ['#f58941', '#f592a4', '#bbda87'] },
    { id: 'velvet', label: 'Velvet', colors: ['#fdc97f', '#da838e', '#cfd869'] },
    { id: 'slate', label: 'Slate', colors: ['#f58941', '#2ea2a7', '#e06c75'] },
  ]
  const darkOnly = $derived(ctrl.state.palette !== 'original')
</script>

<div class="screen">
  <PracticeSection
    id="presets"
    title="Time signature presets"
    description="The chips on the Deck. Each one loads its exact bar: beats, accents and clicks."
    summary={presetsSummary}
    open={opened.includes('presets')}
    onOpen={(o) => setOpen('presets', o)}
    tone="pattern"
  >
    {#if ctrl.state.presets.length === 0}
      <p class="hint">No presets: the Deck shows no preset row.</p>
    {/if}
    <div class="presets" role="list" aria-label="Presets">
      {#each ctrl.state.presets as preset, i (preset.name)}
        <div class="pitem" role="listitem" animate:flip={{ duration: motionMs(160) }}>
          <div class="prow">
            <span class="info">
              <span class="pname">{preset.name}</span>
              <span class="sum">{barSummary(preset.grid)}</span>
            </span>
            <button type="button" class="cell" aria-label="Move {preset.name} up" disabled={i === 0 || editing !== null} onclick={() => ctrl.act.movePreset(i, -1)}>↑</button>
            <button type="button" class="cell" aria-label="Move {preset.name} down" disabled={i === ctrl.state.presets.length - 1 || editing !== null} onclick={() => ctrl.act.movePreset(i, 1)}>↓</button>
            <button type="button" class="cell edit" aria-expanded={editing === i} onclick={() => (editing = editing === i ? null : i)}>Edit</button>
          </div>
          {#if editing === i}
            <div transition:slide={{ duration: motionMs(160) }} onintroend={reveal}>
              <PresetEditor index={i} start={preset} onClose={() => (editing = null)} />
            </div>
          {/if}
        </div>
      {/each}
    </div>
    {#if editing === 'new'}
      <div transition:slide={{ duration: motionMs(160) }} onintroend={reveal}>
        <PresetEditor index={null} start={newStart()} onClose={() => (editing = null)} />
      </div>
    {/if}
    <div class="two">
      <button type="button" class="btn" disabled={full || editing !== null} onclick={() => (editing = 'new')}>+ New preset</button>
      <button type="button" class="btn" disabled={editing !== null} onclick={ctrl.act.resetPresets}>Restore defaults</button>
    </div>
    {#if full}<p class="hint">Up to {MAX_PRESETS} presets. Delete one to add another.</p>{/if}
  </PracticeSection>

  <section class="panel sound tone-pattern">
    <h2>Click sound</h2>
    <div class="chips grid4">
      {#each SOUNDS as s (s.name)}
        <button type="button" class="btn" class:on={ctrl.state.sound === s.name} aria-pressed={ctrl.state.sound === s.name} onclick={() => ctrl.act.setSound(s.name)}>{s.name}</button>
      {/each}
    </div>
    <div class="field">
      <label for="volume">Volume {Math.round(ctrl.state.volume * 100)}%</label>
      <input id="volume" class="slider" type="range" min="0" max="100" value={Math.round(ctrl.state.volume * 100)} oninput={(e) => ctrl.act.setVolume(Number(e.currentTarget.value) / 100)} />
    </div>
  </section>

  <section class="panel">
    <h2>Screen</h2>
    <button type="button" class="switch" role="switch" aria-checked={ctrl.state.wakeLock} onclick={ctrl.act.toggleWake}>
      <span>Keep the screen awake</span><span class="state">{ctrl.state.wakeLock ? 'On' : 'Off'}</span>
    </button>
    <button type="button" class="switch" role="switch" aria-checked={ctrl.state.flash} onclick={() => ctrl.act.setFlash(!ctrl.state.flash)}>
      <span>Flash on every beat</span><span class="state">{ctrl.state.flash ? 'On' : 'Off'}</span>
    </button>
  </section>

  <section class="panel">
    <h2>Appearance</h2>
    <div class="palettes" role="group" aria-label="Colours">
      {#each PALETTE_CHIPS as p (p.id)}
        <button type="button" class="btn pal" class:on={ctrl.state.palette === p.id} aria-pressed={ctrl.state.palette === p.id} onclick={() => ctrl.act.setPalette(p.id)}>
          <span class="plabel">{p.label}</span>
          <span class="swatches" aria-hidden="true">{#each p.colors as c, i (i)}<i style="background: {c}"></i>{/each}</span>
        </button>
      {/each}
    </div>
    <div class="seg" role="group" aria-label="Theme">
      {#each THEMES as t (t.id)}
        <button type="button" class:on={ctrl.state.theme === t.id} aria-pressed={ctrl.state.theme === t.id} disabled={darkOnly && t.id !== 'dark'} onclick={() => ctrl.act.setTheme(t.id)}>{t.label}</button>
      {/each}
    </div>
    {#if darkOnly}<p class="hint">Light is only for the Original colours.</p>{/if}
    <button type="button" class="switch" role="switch" aria-checked={ctrl.state.largeType} onclick={() => ctrl.act.setLargeType(!ctrl.state.largeType)}>
      <span>Large type</span><span class="state">{ctrl.state.largeType ? 'On' : 'Off'}</span>
    </button>
    <button type="button" class="switch" role="switch" aria-checked={ctrl.state.leftHanded} onclick={() => ctrl.act.setLeftHanded(!ctrl.state.leftHanded)}>
      <span>Mirror</span><span class="state">{ctrl.state.leftHanded ? 'On' : 'Off'}</span>
    </button>
  </section>

  <section class="panel">
    <h2>Backup</h2>
    <div class="two">
      <button type="button" class="btn" onclick={ctrl.act.exportJson}>Copy backup</button>
      <button type="button" class="btn" onclick={ctrl.act.importJson}>Import backup</button>
    </div>
    <Notice key="backup" />
    <p class="hint">A backup holds your songs, albums and settings as text you can keep anywhere.</p>
    {#if ctrl.view.rescued}
      <div class="two">
        <button type="button" class="btn" onclick={ctrl.act.copyRescued}>Copy rescued data</button>
        <button type="button" class="btn danger" onclick={ctrl.act.discardRescued}>Discard</button>
      </div>
      <Notice key="rescue" />
      <p class="hint">Data that couldn't be loaded, or that an import replaced, was kept here so nothing is lost.</p>
    {/if}
  </section>

  {#if ctrl.view.install !== 'none'}
    <section class="panel">
      <h2>Install</h2>
      {#if ctrl.view.install === 'prompt'}
        <button type="button" class="btn" onclick={ctrl.act.install}>Install Vamp</button>
      {/if}
      <p class="hint">
        {ctrl.view.install === 'ios'
          ? 'In Safari, tap Share, then Add to Home Screen.'
          : 'It opens like an app, full screen, and works offline.'}
      </p>
    </section>
  {/if}

  {#if releases.length > 0}
    <PracticeSection
      id="changes"
      title="What's new"
      description="What changed in each version."
      summary={releaseTitle(releases[0])}
      open={opened.includes('changes')}
      onOpen={(o) => setOpen('changes', o)}
    >
      {#each releases as r (r.version)}
        <div class="release">
          <h3>{releaseTitle(r)}</h3>
          <ul>
            {#each r.items as item, i (i)}<li>{item}</li>{/each}
          </ul>
        </div>
      {/each}
    </PracticeSection>
  {/if}

  <section class="panel">
    <h2>About</h2>
    <p class="hint">Vamp is a metronome for drummers. It runs in your browser, works offline once installed, and keeps everything on this device.</p>
    <p class="hint">Version {APP_VERSION} ({APP_BUILD})</p>
    <div><button type="button" class="btn" onclick={ctrl.act.startTour}>Show the tutorial</button></div>
  </section>
</div>

<style>
  .two { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
  .release h3 { font-size: .75rem; font-weight: 800; letter-spacing: .06em; color: var(--dim); margin-bottom: 4px; }
  .release ul { padding-left: 18px; display: flex; flex-direction: column; gap: 4px; }
  .release li { font-size: .85rem; line-height: 1.4; color: var(--text-2); }
  .chips.grid4 .btn { text-transform: capitalize; }
  .palettes { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 4px; }
  .pal { flex-direction: column; gap: 7px; padding: 8px 2px; min-height: calc(var(--hit) * 1.35); font-size: 0.66rem; letter-spacing: 0.02em; }
  .plabel { white-space: nowrap; }
  .swatches { display: flex; gap: 2px; }
  .swatches i { display: block; width: 10px; height: 10px; }
  .sound .btn.on { background: var(--pattern-on, var(--text)); color: var(--pattern-on-ink, var(--bg)); border-color: var(--pattern-on, var(--text)); }
  .presets, .pitem { display: flex; flex-direction: column; gap: 4px; }
  .prow {
    display: grid; grid-template-columns: minmax(0, 1fr) var(--hit) var(--hit) auto;
    gap: 4px; align-items: stretch;
  }
  .prow .info {
    display: flex; flex-direction: column; justify-content: center; gap: 3px; min-width: 0;
    padding: 4px 10px; border: 1px solid var(--line); background: var(--surface2);
  }
  .prow .pname { font-weight: 900; font-size: 0.95rem; line-height: 1; }
  .prow .sum { font-size: 0.68rem; color: var(--dim); line-height: 1.1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .prow .cell { min-height: var(--hit); border: 1px solid var(--line-hi); background: var(--surface); font-weight: 900; }
  .prow .cell.edit { padding: 0 12px; font-size: 0.75rem; letter-spacing: 0.06em; text-transform: uppercase; }
  .prow .cell[aria-expanded="true"] { background: var(--text); color: var(--bg); border-color: var(--text); }
</style>
