<script lang="ts">
  import { rampMode, withRampMode, type RampMode } from '../domain/tempoRamp.ts'
  import { CHANCE_DEFAULT } from '../domain/mutePattern.ts'
  import Stepper from './Stepper.svelte'
  import { useCtrl } from './ctrl.ts'
  const ctrl = useCtrl()

  const d = $derived(ctrl.draft)
  const mode = $derived(rampMode(d.ramp))
  const gapRandom = $derived(Boolean(d.mute.random))

  const MODES: { id: RampMode; label: string }[] = [
    { id: 'sec', label: 'Per second' },
    { id: 'bar', label: 'Per bar' },
    { id: 'every', label: 'Every N bars' },
  ]

  function setMode(next: RampMode) {
    ctrl.draft.ramp = withRampMode(ctrl.draft.ramp, next)
  }

  const rampHint = $derived.by(() => {
    const r = d.ramp
    const dir = r.endBpm >= r.startBpm ? 'up' : 'down'
    const how = mode === 'sec' ? 'every second' : mode === 'bar' ? 'every bar' : `after every ${r.everyBars ?? 4} bars`
    return `Starts at ${r.startBpm} BPM and goes ${dir} by ${r.step} BPM ${how}, until ${r.endBpm}.`
  })
</script>

<div class="screen">
  <section class="panel">
    <h2>Tempo ramp and speed trainer</h2>
    <button type="button" class="switch" role="switch" aria-checked={d.ramp.active} onclick={() => (ctrl.draft.ramp.active = !ctrl.draft.ramp.active)}>
      <span>Change tempo while playing</span><span class="state">{d.ramp.active ? 'On' : 'Off'}</span>
    </button>
    <div class="field"><span class="lbl">Start</span><Stepper label="Start BPM" value={d.ramp.startBpm} min={20} max={300} format={(v) => `${v} BPM`} onChange={(v) => (ctrl.draft.ramp.startBpm = v)} /></div>
    <div class="field"><span class="lbl">End</span><Stepper label="End BPM" value={d.ramp.endBpm} min={20} max={300} format={(v) => `${v} BPM`} onChange={(v) => (ctrl.draft.ramp.endBpm = v)} /></div>
    <div class="seg" role="group" aria-label="When the tempo steps">
      {#each MODES as m (m.id)}
        <button type="button" class:on={mode === m.id} aria-pressed={mode === m.id} onclick={() => setMode(m.id)}>{m.label}</button>
      {/each}
    </div>
    {#if mode === 'every'}
      <div class="field"><span class="lbl">Every</span><Stepper label="Bars between steps" value={d.ramp.everyBars ?? 4} min={2} max={64} format={(v) => `${v} bars`} onChange={(v) => (ctrl.draft.ramp.everyBars = v)} /></div>
    {/if}
    <div class="field"><span class="lbl">Step</span><Stepper label="Step size" value={d.ramp.step} min={0.5} max={20} step={0.5} format={(v) => `${v} BPM`} onChange={(v) => (ctrl.draft.ramp.step = v)} /></div>
    <div class="field"><span class="lbl">Never above</span><Stepper label="Highest tempo" value={d.ramp.maxBpm} min={20} max={300} format={(v) => `${v} BPM`} onChange={(v) => (ctrl.draft.ramp.maxBpm = v)} /></div>
    <p class="hint" class:warn={ctrl.view.rampBlocked}>{ctrl.view.rampBlocked ? 'Start and end are the same, so the tempo cannot move. Change one.' : rampHint}</p>
  </section>

  <section class="panel">
    <h2>Gap click</h2>
    <button type="button" class="switch" role="switch" aria-checked={d.mute.active} onclick={() => (ctrl.draft.mute.active = !ctrl.draft.mute.active)}>
      <span>Drop the click for some bars</span><span class="state">{d.mute.active ? 'On' : 'Off'}</span>
    </button>
    <div class="seg" role="group" aria-label="Gap pattern">
      <button type="button" class:on={!gapRandom} aria-pressed={!gapRandom} onclick={() => { delete ctrl.draft.mute.random; delete ctrl.draft.mute.chance }}>Alternate</button>
      <button type="button" class:on={gapRandom} aria-pressed={gapRandom} onclick={() => { ctrl.draft.mute.random = true; ctrl.draft.mute.chance = ctrl.draft.mute.chance ?? CHANCE_DEFAULT }}>Random</button>
    </div>
    {#if gapRandom}
      <div class="field"><span class="lbl">Silent bars</span><Stepper label="Chance a bar is silent" value={d.mute.chance ?? CHANCE_DEFAULT} min={5} max={95} step={5} format={(v) => `${v}%`} onChange={(v) => (ctrl.draft.mute.chance = v)} /></div>
      <p class="hint">Each bar is silent by chance, so you keep time without knowing when.</p>
    {:else}
      <div class="field"><span class="lbl">Bars you hear</span><Stepper label="Bars you hear" value={d.mute.barsOn} min={1} max={32} onChange={(v) => (ctrl.draft.mute.barsOn = v)} /></div>
      <div class="field"><span class="lbl">Bars silent</span><Stepper label="Bars silent" value={d.mute.barsOff} min={1} max={32} onChange={(v) => (ctrl.draft.mute.barsOff = v)} /></div>
    {/if}
  </section>

  <section class="panel">
    <h2>Stop automatically</h2>
    <button type="button" class="switch" role="switch" aria-checked={d.duration.active} onclick={() => (ctrl.draft.duration.active = !ctrl.draft.duration.active)}>
      <span>Stop after a set time</span><span class="state">{d.duration.active ? 'On' : 'Off'}</span>
    </button>
    <div class="field"><span class="lbl">After</span><Stepper label="Duration" value={d.duration.value} min={1} max={999} onChange={(v) => (ctrl.draft.duration.value = v)} /></div>
    <div class="seg" role="group" aria-label="Duration unit">
      {#each [['bars', 'Bars'], ['sec', 'Seconds'], ['min', 'Minutes']] as [id, label] (id)}
        <button type="button" class:on={d.duration.unit === id} aria-pressed={d.duration.unit === id} onclick={() => (ctrl.draft.duration.unit = id as 'bars' | 'sec' | 'min')}>{label}</button>
      {/each}
    </div>
    <button type="button" class="switch" role="switch" aria-checked={d.autoAdvance} onclick={() => (ctrl.draft.autoAdvance = !ctrl.draft.autoAdvance)}>
      <span>Then play the next song</span><span class="state">{d.autoAdvance ? 'On' : 'Off'}</span>
    </button>
  </section>

  <p class="hint">Changes here reach the metronome when you tap Apply, which stops playback. They are saved with the song.</p>

  <div class="actions">
    <button type="button" class="btn primary" disabled={ctrl.view.rampBlocked} onclick={ctrl.act.applyDraft}>{ctrl.view.applied ? 'Applied ✓' : 'Apply'}</button>
    <button type="button" class="btn" disabled={!ctrl.view.draftDirty} onclick={ctrl.act.revertDraft}>Revert</button>
  </div>
</div>

<style>
  .actions {
    position: sticky; bottom: -14px; margin: 0 -12px -14px; padding: 8px 12px;
    display: grid; grid-template-columns: 2fr 1fr; gap: 8px;
    background: var(--bg); border-top: 1px solid var(--line-hi);
  }
</style>
