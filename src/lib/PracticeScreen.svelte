<script lang="ts">
  import { EVERY_MAX, STEP_MAX, STEP_MIN, rampGoal, rampSentence, rampSummary, type RampThen, type RampUnit } from '../domain/tempoRamp.ts'
  import { CHANCE_DEFAULT } from '../domain/mutePattern.ts'
  import { LADDER_EVERY_MAX, ladderSentence, ladderSummary, type LadderThen } from '../domain/subdivisionLadder.ts'
  import { MAX_CLICKS, MIN_CLICKS } from '../domain/constants.ts'
  import type { DurationConfig } from '../domain/duration.ts'
  import { BPM_MAX, BPM_MIN } from '../domain/bpm.ts'
  import { loadPracticeClosed, savePracticeClosed } from '../storage/persistence.ts'
  import PracticeSection from './PracticeSection.svelte'
  import Stepper from './Stepper.svelte'
  import { useCtrl } from './ctrl.ts'
  const ctrl = useCtrl()

  const s = $derived(ctrl.state)
  const deckBpm = $derived(ctrl.view.rampStartBpm)
  const gapRandom = $derived(Boolean(s.mute.random))

  let closed = $state(loadPracticeClosed())
  function setOpen(id: string, open: boolean) {
    closed = open ? closed.filter((c) => c !== id) : [...closed, id]
    savePracticeClosed(closed)
  }

  const UNITS: { id: RampUnit; label: string }[] = [
    { id: 'bars', label: 'Bars' },
    { id: 'sec', label: 'Seconds' },
  ]
  const GOALS: { toMax: boolean; label: string }[] = [
    { toMax: false, label: 'To a tempo' },
    { toMax: true, label: 'No limit' },
  ]
  const THENS: { id: RampThen; label: string }[] = [
    { id: 'stay', label: 'Stay' },
    { id: 'stop', label: 'Stop' },
    { id: 'repeat', label: 'Back and forth' },
  ]
  const LADDER_THENS: { id: LadderThen; label: string }[] = [
    { id: 'stay', label: 'Stay' },
    { id: 'repeat', label: 'Again' },
    { id: 'bounce', label: 'Back and forth' },
  ]
  const DURATION_UNITS: { id: DurationConfig['unit']; label: string }[] = [
    { id: 'bars', label: 'Bars' },
    { id: 'sec', label: 'Seconds' },
    { id: 'min', label: 'Minutes' },
  ]

  function setRampUnit(unit: RampUnit) {
    ctrl.state.ramp.unit = unit
    ctrl.state.ramp.every = Math.min(ctrl.state.ramp.every, EVERY_MAX[unit])
  }

  const gapSummary = $derived(
    gapRandom ? `Random, ${s.mute.chance ?? CHANCE_DEFAULT}% of bars silent` : `${s.mute.barsOn} bars on, ${s.mute.barsOff} silent`,
  )
  const stopSummary = $derived.by(() => {
    const d = s.duration
    const unit = DURATION_UNITS.find((u) => u.id === d.unit)?.label.toLowerCase() ?? d.unit
    return `After ${d.value} ${d.value === 1 ? unit.replace(/s$/, '') : unit}${s.autoAdvance ? ', then the next song' : ''}`
  })
</script>

<div class="screen">
  <PracticeSection
    id="ramp"
    title="Tempo ramp"
    description="Speed up or slow down from the Deck tempo."
    summary={rampSummary(s.ramp, deckBpm)}
    active={s.ramp.active}
    open={!closed.includes('ramp')}
    onActive={(on) => (ctrl.state.ramp.active = on)}
    onOpen={(open) => setOpen('ramp', open)}
    tone="time"
  >
    <div class="field"><span class="lbl">Step</span><Stepper label="Step size" value={s.ramp.step} min={STEP_MIN} max={STEP_MAX} unit="BPM" onChange={(v) => (ctrl.state.ramp.step = v)} /></div>
    <div class="field"><span class="lbl">Every</span><Stepper label="Steps every" value={s.ramp.every} min={1} max={EVERY_MAX[s.ramp.unit]} unit={s.ramp.unit === 'bars' ? 'bars' : 'sec'} onChange={(v) => (ctrl.state.ramp.every = v)} /></div>
    <div class="seg" role="group" aria-label="Count steps in">
      {#each UNITS as u (u.id)}
        <button type="button" class:on={s.ramp.unit === u.id} aria-pressed={s.ramp.unit === u.id} onclick={() => setRampUnit(u.id)}>{u.label}</button>
      {/each}
    </div>
    <div class="seg" role="group" aria-label="Ramp goal">
      {#each GOALS as g (g.label)}
        <button type="button" class:on={s.ramp.toMax === g.toMax} aria-pressed={s.ramp.toMax === g.toMax} onclick={() => (ctrl.state.ramp.toMax = g.toMax)}>{g.label}</button>
      {/each}
    </div>
    {#if !s.ramp.toMax}
      <div class="field"><span class="lbl">To</span><Stepper label="Target tempo" value={s.ramp.targetBpm} min={BPM_MIN} max={BPM_MAX} unit="BPM" onChange={(v) => (ctrl.state.ramp.targetBpm = v)} /></div>
      <div class="seg" role="group" aria-label="When it gets there">
        {#each THENS as t (t.id)}
          <button type="button" class:on={s.ramp.then === t.id} aria-pressed={s.ramp.then === t.id} onclick={() => (ctrl.state.ramp.then = t.id)}>{t.label}</button>
        {/each}
      </div>
    {/if}
    <p class="hint" class:warn={deckBpm === rampGoal(s.ramp)}>{rampSentence(s.ramp, deckBpm, s.grid.length)} Stopping returns to the starting tempo.</p>
  </PracticeSection>

  <PracticeSection
    id="ladder"
    title="Subdivision ladder"
    description="Step every beat through more clicks, bar after bar."
    summary={ladderSummary(s.ladder)}
    active={s.ladder.active}
    open={!closed.includes('ladder')}
    onActive={(on) => (ctrl.state.ladder.active = on)}
    onOpen={(open) => setOpen('ladder', open)}
    tone="pattern"
  >
    <div class="field"><span class="lbl">From</span><Stepper label="Clicks per beat to start with" value={s.ladder.from} min={MIN_CLICKS} max={MAX_CLICKS} unit="clicks" onChange={(v) => (ctrl.state.ladder.from = v)} /></div>
    <div class="field"><span class="lbl">To</span><Stepper label="Clicks per beat to end with" value={s.ladder.to} min={MIN_CLICKS} max={MAX_CLICKS} unit="clicks" onChange={(v) => (ctrl.state.ladder.to = v)} /></div>
    <div class="field"><span class="lbl">Every</span><Stepper label="Each step lasts" value={s.ladder.every} min={1} max={LADDER_EVERY_MAX} unit="bars" onChange={(v) => (ctrl.state.ladder.every = v)} /></div>
    <div class="seg" role="group" aria-label="After the last step">
      {#each LADDER_THENS as t (t.id)}
        <button type="button" class:on={s.ladder.then === t.id} aria-pressed={s.ladder.then === t.id} onclick={() => (ctrl.state.ladder.then = t.id)}>{t.label}</button>
      {/each}
    </div>
    <p class="hint">{ladderSentence(s.ladder)} The bar keeps its beats and accents; muted clicks are ignored while it runs.</p>
  </PracticeSection>

  <PracticeSection
    id="gap"
    title="Gap click"
    description="Drop the click for some bars to test your time."
    summary={gapSummary}
    active={s.mute.active}
    open={!closed.includes('gap')}
    onActive={(on) => (ctrl.state.mute.active = on)}
    onOpen={(open) => setOpen('gap', open)}
    tone="pattern"
  >
    <div class="seg" role="group" aria-label="Gap pattern">
      <button type="button" class:on={!gapRandom} aria-pressed={!gapRandom} onclick={() => { delete ctrl.state.mute.random; delete ctrl.state.mute.chance }}>Alternate</button>
      <button type="button" class:on={gapRandom} aria-pressed={gapRandom} onclick={() => { ctrl.state.mute.random = true; ctrl.state.mute.chance = ctrl.state.mute.chance ?? CHANCE_DEFAULT }}>Random</button>
    </div>
    {#if gapRandom}
      <div class="field"><span class="lbl">Silent bars</span><Stepper label="Chance a bar is silent" value={s.mute.chance ?? CHANCE_DEFAULT} min={5} max={95} step={5} unit="%" onChange={(v) => (ctrl.state.mute.chance = v)} /></div>
      <p class="hint">Each bar is silent by chance, so you keep time without knowing when.</p>
    {:else}
      <div class="field"><span class="lbl">Bars you hear</span><Stepper label="Bars you hear" value={s.mute.barsOn} min={1} max={32} onChange={(v) => (ctrl.state.mute.barsOn = v)} /></div>
      <div class="field"><span class="lbl">Bars silent</span><Stepper label="Bars silent" value={s.mute.barsOff} min={1} max={32} onChange={(v) => (ctrl.state.mute.barsOff = v)} /></div>
    {/if}
  </PracticeSection>

  <PracticeSection
    id="stop"
    title="Auto stop"
    description="Stop after a set time, then play the next song if you like."
    summary={stopSummary}
    active={s.duration.active}
    open={!closed.includes('stop')}
    onActive={(on) => (ctrl.state.duration.active = on)}
    tone="run"
    onOpen={(open) => setOpen('stop', open)}
  >
    <div class="field"><span class="lbl">After</span><Stepper label="Duration" value={s.duration.value} min={1} max={999} onChange={(v) => (ctrl.state.duration.value = v)} /></div>
    <div class="seg" role="group" aria-label="Duration unit">
      {#each DURATION_UNITS as u (u.id)}
        <button type="button" class:on={s.duration.unit === u.id} aria-pressed={s.duration.unit === u.id} onclick={() => (ctrl.state.duration.unit = u.id)}>{u.label}</button>
      {/each}
    </div>
    <button type="button" class="switch" role="switch" aria-checked={s.autoAdvance} onclick={() => (ctrl.state.autoAdvance = !ctrl.state.autoAdvance)}>
      <span>Then play the next song</span><span class="mark"></span>
    </button>
  </PracticeSection>
</div>
