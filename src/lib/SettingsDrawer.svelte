<script lang="ts">
  import { fly } from 'svelte/transition'
  import { cubicOut } from 'svelte/easing'
  import type { AppState, DurationConfig } from '../domain/state.ts'
  import type { SoundName } from '../domain/sounds.ts'
  import { SOUNDS } from '../domain/sounds.ts'
  import { formatTime } from '../domain/duration.ts'
  import type { TempoRamp } from '../domain/tempoRamp.ts'
  import type { MutePattern } from '../domain/mutePattern.ts'

  let {
    state,
    ramp,
    mute,
    duration,
    appliedRamp,
    appliedMute,
    appliedDuration,
    onApply,
    onRevert,
    justApplied,
    onClose,
  }: {
    state: AppState
    /** Pending drafts — edits land here, applied only on Apply. */
    ramp: TempoRamp
    mute: MutePattern
    duration: DurationConfig
    /** Committed config the running clock is actually using. */
    appliedRamp: TempoRamp
    appliedMute: MutePattern
    appliedDuration: DurationConfig
    onApply: () => void
    onRevert: () => void
    justApplied: boolean
    onClose: () => void
  } = $props()

  function shallowEqual<T extends object>(a: T, b: T): boolean {
    return (Object.keys(a) as (keyof T)[]).every((k) => a[k] === b[k])
  }

  let dirty = $derived(
    !shallowEqual(ramp, appliedRamp) ||
      !shallowEqual(mute, appliedMute) ||
      !shallowEqual(duration, appliedDuration),
  )

  let rampEqual = $derived(ramp.startBpm === ramp.endBpm)
  let rampActiveBlocked = $derived(ramp.active && rampEqual)
  let canApply = $derived(dirty && !rampActiveBlocked)
  let rampDirection = $derived(
    ramp.endBpm > ramp.startBpm ? '↑ Speeding up' : '↓ Slowing down',
  )
</script>

<div class="sheet" transition:fly={{ y: 120, duration: 240, easing: cubicOut }}>
  <div class="sheet-header">
    <span class="sheet-title">Settings</span>
    <button class="close" onclick={onClose} aria-label="Close settings">&#215;</button>
  </div>

  <div class="row">
    <label for="sfx-sound">Sound</label>
    <select id="sfx-sound" value={state.sound}
      onchange={(e) => state.sound = e.currentTarget.value as SoundName}
    >
      {#each SOUNDS as s}
        <option value={s.name}>{s.name}</option>
      {/each}
    </select>
  </div>

  <div class="row">
    <label for="sfx-volume">Volume</label>
    <div class="value-right">
      <input id="sfx-volume" class="slider" type="range" min="0" max="1" step="0.1"
        value={state.volume}
        oninput={(e) => state.volume = +e.currentTarget.value}
      />
      <span class="val-num">{Math.round(state.volume * 100)}%</span>
    </div>
  </div>

  <div class="row">
    <span class="outer-label">Duration limit</span>
    <label class="check">
      <input type="checkbox" aria-label="Duration limit" bind:checked={duration.active} />
      <span class="box" aria-hidden="true"></span>
    </label>
  </div>
  {#if duration.active}
    <div class="row">
      <span></span>
      <div class="value-right">
        <input class="num" type="number" bind:value={duration.value}
          min="1" max="9999" aria-label="Duration" />
        <select class="unit-select" aria-label="Duration unit" bind:value={duration.unit}>
          <option value="bars">bars</option>
          <option value="sec">sec</option>
          <option value="min">min</option>
        </select>
      </div>
    </div>
  {/if}

  <div class="row">
    <span class="outer-label">Tempo ramp</span>
    <label class="check">
      <input type="checkbox" aria-label="Tempo ramp"
        disabled={!ramp.active && rampEqual}
        bind:checked={ramp.active}
      />
      <span class="box" aria-hidden="true"></span>
    </label>
  </div>
  {#if rampEqual}
    <div class="row">
      <span class="warn-inline">Start and end tempo must be different.</span>
    </div>
  {/if}
  {#if ramp.active || rampEqual}
    <div class="row">
      <span></span>
      <div class="value-right">
        <input class="num" type="number" bind:value={ramp.startBpm} min="20" max="300" aria-label="Start BPM" />
        <span class="arrow">→</span>
        <input class="num" type="number" bind:value={ramp.endBpm} min="20" max="300" aria-label="End BPM" />
      </div>
    </div>
    {#if !rampEqual}
      <div class="row">
        <span class="direction">{rampDirection}</span>
      </div>
    {/if}
    <div class="row">
      <span></span>
      <div class="value-right">
        <select aria-label="Ramp rate"
          value={ramp.perBar ? 'per bar' : 'per sec'}
          onchange={(e) => ramp.perBar = e.currentTarget.value === 'per bar'}
        >
          <option>per bar</option>
          <option>per sec</option>
        </select>
        <label class="pair"><span>Step</span>
          <input class="num sm" type="number" bind:value={ramp.step} min="1" aria-label="Step" /></label>
        <label class="pair"><span>Max</span>
          <input class="num sm" type="number" bind:value={ramp.maxBpm} aria-label="Max BPM" /></label>
      </div>
    </div>
  {/if}

  <div class="row">
    <span class="outer-label">Mute</span>
    <label class="check">
      <input type="checkbox" aria-label="Mute" bind:checked={mute.active} />
      <span class="box" aria-hidden="true"></span>
    </label>
  </div>
  {#if mute.active}
    <div class="row">
      <span></span>
      <div class="value-right">
        <input class="num sm" type="number" bind:value={mute.barsOn} aria-label="Bars on" />
        <span class="dim">on</span>
        <input class="num sm" type="number" bind:value={mute.barsOff} aria-label="Bars off" />
        <span class="dim">off</span>
      </div>
    </div>
  {/if}

  <div class="row">
    <span class="outer-label">Elapsed</span>
    <div class="value-right stopwatch">
      <span class="sw-item bars"><b>{state.elapsedBars}</b> bars</span>
      <span class="sw-item sep"><b>{formatTime(state.elapsedSec)}</b></span>
    </div>
  </div>

  <div class="rules-note">
    Ramp, mute, and duration changes take effect when you tap Apply, which stops the metronome.
  </div>

  <div class="actions">
    <button class="action ghost" disabled={!dirty} onclick={onRevert}>Revert changes</button>
    <button class="action primary" disabled={!canApply} onclick={onApply}>
      {justApplied ? 'Applied ✓' : 'Apply'}
    </button>
  </div>
</div>

<style>
  .sheet {
    position: fixed; left: 0; right: 0; bottom: 0; z-index: 60;
    max-width: 480px; margin: 0 auto;
    display: flex; flex-direction: column; gap: 0.85rem;
    max-height: 78vh; overflow-y: auto;
    background: var(--bg);
    border: 1px solid var(--border); border-bottom: none;
    border-radius: 16px 16px 0 0;
    padding: 1rem 1.25rem calc(1.25rem + env(safe-area-inset-bottom));
    box-shadow: 0 -10px 36px color-mix(in srgb, #000 45%, transparent);
  }
  .sheet-header {
    display: flex; align-items: center; justify-content: space-between;
    border-bottom: 1px solid var(--border); padding-bottom: 0.65rem;
  }
  .sheet-title {
    font-size: 0.85rem; letter-spacing: 0.16em; text-transform: uppercase;
    color: var(--brass);
  }
  .close {
    background: none; border: none; color: var(--muted); cursor: pointer;
    font-size: 1.25rem; line-height: 1; padding: 0.2rem 0.4rem;
    transition: color 0.15s;
    -webkit-user-select: none; user-select: none; touch-action: manipulation;
    -webkit-touch-callout: none;
  }
  .close:hover { color: var(--text); }
  .row {
    display: flex; justify-content: space-between; align-items: center; gap: 0.75rem;
  }
  .row label {
    display: flex; align-items: center; gap: 0.5rem;
    font-size: 0.82rem; color: var(--muted);
  }
  .outer-label {
    font-size: 0.82rem; color: var(--muted);
  }
  .value-right {
    display: flex; align-items: center; gap: 0.5rem; justify-content: flex-end;
  }
  .num, select {
    background: var(--panel-2); border: 1px solid var(--border); color: var(--text);
    border-radius: 5px; padding: 0.35rem 0.6rem; font-size: 0.9rem;
    font-family: Georgia, 'Times New Roman', serif; text-align: center; width: 74px;
  }
  .num { appearance: textfield; -moz-appearance: textfield; }
  .num.sm { width: 56px; }
  .arrow { color: var(--dim); font-size: 0.85rem; }
  .dim { color: var(--dim); font-size: 0.7rem; }
  .pair {
    display: flex; align-items: center; gap: 0.4rem;
    font-size: 0.7rem; color: var(--muted); margin-left: 0.3rem;
  }
  .direction {
    font-size: 0.82rem; color: var(--ok); font-style: italic;
  }
  .warn-inline {
    font-size: 0.78rem; color: var(--warn);
  }
  .rules-note {
    font-size: 0.72rem; color: var(--dim); line-height: 1.4;
    border-top: 1px solid var(--border); padding-top: 0.5rem;
  }
  .actions {
    display: flex; gap: 0.6rem;
  }
  .action {
    flex: 1; border-radius: 7px; padding: 0.55rem 0.75rem;
    font-size: 0.85rem; font-family: Georgia, 'Times New Roman', serif;
    cursor: pointer; transition: all 0.15s;
    -webkit-user-select: none; user-select: none; touch-action: manipulation;
    -webkit-touch-callout: none;
  }
  .action.primary {
    background: var(--accent); border: none; color: var(--on-accent); font-weight: 600;
  }
  .action.primary:hover:not(:disabled) { background: var(--accent-hi); }
  .action.ghost {
    background: none; border: 1px solid var(--border); color: var(--muted);
  }
  .action.ghost:hover:not(:disabled) { border-color: var(--border-hi); color: var(--text); }
  .action:disabled { opacity: 0.35; cursor: default; }

  /* --- custom checkbox --- */
  .check {
    position: relative; display: inline-flex; cursor: pointer; line-height: 0;
  }
  .check input {
    position: absolute; opacity: 0; width: 1px; height: 1px; pointer-events: none;
  }
  .check input:disabled + .box { opacity: 0.35; }
  .check .box {
    width: 20px; height: 20px; border-radius: 5px;
    border: 1px solid var(--border-hi); background: var(--panel-2);
    position: relative; transition: background 0.12s, border-color 0.12s;
  }
  .check .box::after {
    content: ""; position: absolute; left: 6px; top: 2px;
    width: 5px; height: 10px; opacity: 0;
    border: solid var(--on-accent); border-width: 0 2.5px 2.5px 0;
    transform: rotate(45deg) scale(0.6); transition: opacity 0.12s, transform 0.12s;
  }
  .check input:checked + .box { background: var(--brass); border-color: var(--brass); }
  .check input:checked + .box::after { opacity: 1; transform: rotate(45deg) scale(1); }
  .check input:focus-visible + .box { outline: 1px solid var(--brass-dim); outline-offset: 3px; }
  .check:hover input:enabled + .box { border-color: var(--border-hi); }

  /* --- custom range slider --- */
  .slider {
    flex: 1; max-width: 130px;
    -webkit-appearance: none; appearance: none;
    background: transparent; height: 22px; cursor: pointer;
  }
  .slider:focus { outline: none; }
  .slider::-webkit-slider-runnable-track {
    height: 3px; border-radius: 2px;
    background: linear-gradient(var(--border), var(--border));
  }
  .slider::-webkit-slider-thumb {
    -webkit-appearance: none; appearance: none;
    width: 16px; height: 16px; margin-top: -6.5px;
    border-radius: 50%;
    background: linear-gradient(var(--brass-hi), var(--brass-dim));
    border: 1px solid var(--brass-dim);
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.4);
  }
  .slider::-moz-range-track {
    height: 3px; border-radius: 2px; background: var(--border);
  }
  .slider::-moz-range-thumb {
    width: 14px; height: 14px; border-radius: 50%;
    background: linear-gradient(var(--brass-hi), var(--brass-dim));
    border: 1px solid var(--brass-dim);
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.4);
  }
  .slider:focus-visible { outline: 1px solid var(--brass-dim); outline-offset: 3px; border-radius: 3px; }
  .val-num { font-size: 0.8rem; color: var(--text); min-width: 2.6rem; text-align: right; font-variant-numeric: tabular-nums; }
  .unit-select { width: auto; padding-right: 0.4rem; }

  .stopwatch { gap: 1rem; font-variant-numeric: tabular-nums; font-feature-settings: 'tnum'; }
  .sw-item b { color: var(--text); font-weight: 600; }
  .sw-item { color: var(--dim); font-size: 0.85rem; white-space: nowrap; }
  /* fixed widths so the ever-changing numbers never reflow or shift */
  .sw-item.bars { min-width: 4.6rem; text-align: right; }
  .sw-item.sep { min-width: 4rem; text-align: right; }
  .sep b { font-size: 0.95rem; }
</style>