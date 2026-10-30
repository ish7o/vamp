<script lang="ts">
  import { SOUNDS } from '../domain/sounds.ts'
  import type { Theme } from '../domain/state.ts'
  import { useCtrl } from './ctrl.ts'
  const ctrl = useCtrl()

  const PANS = [
    { id: 'left', label: 'Left only' },
    { id: 'center', label: 'Both' },
    { id: 'right', label: 'Right only' },
  ] as const
  const THEMES: { id: Theme; label: string }[] = [
    { id: 'dark', label: 'Dark' },
    { id: 'light', label: 'Light' },
    { id: 'auto', label: 'Match system' },
  ]
</script>

<div class="screen">
  <section class="panel">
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
    <div class="lbl">In-ear side</div>
    <div class="seg" role="group" aria-label="In-ear side">
      {#each PANS as p (p.id)}
        <button type="button" class:on={ctrl.state.pan === p.id} aria-pressed={ctrl.state.pan === p.id} onclick={() => ctrl.act.setPan(p.id)}>{p.label}</button>
      {/each}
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
    <div class="seg" role="group" aria-label="Theme">
      {#each THEMES as t (t.id)}
        <button type="button" class:on={ctrl.state.theme === t.id} aria-pressed={ctrl.state.theme === t.id} onclick={() => ctrl.act.setTheme(t.id)}>{t.label}</button>
      {/each}
    </div>
    <button type="button" class="switch" role="switch" aria-checked={ctrl.state.largeType} onclick={() => ctrl.act.setLargeType(!ctrl.state.largeType)}>
      <span>Large type</span><span class="state">{ctrl.state.largeType ? 'On' : 'Off'}</span>
    </button>
    <button type="button" class="switch" role="switch" aria-checked={ctrl.state.leftHanded} onclick={() => ctrl.act.setLeftHanded(!ctrl.state.leftHanded)}>
      <span>Left-handed layout</span><span class="state">{ctrl.state.leftHanded ? 'On' : 'Off'}</span>
    </button>
  </section>

  <section class="panel">
    <h2>Backup</h2>
    <div class="two">
      <button type="button" class="btn" onclick={ctrl.act.exportJson}>Copy backup</button>
      <button type="button" class="btn" onclick={ctrl.act.importJson}>Import backup</button>
    </div>
    <p class="hint">A backup holds your songs, albums and settings as text you can keep anywhere.</p>
  </section>

  <section class="panel">
    <h2>About</h2>
    <p class="hint">Cliknoet is a metronome for drummers. It runs in your browser, works offline once installed, and keeps everything on this device. Development build.</p>
  </section>
</div>

<style>
  .lbl { font-size: 0.7rem; font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase; color: var(--dim); }
  .two { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
  .chips.grid4 .btn { text-transform: capitalize; }
</style>
