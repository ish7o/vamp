<script lang="ts">
  import type { AppState } from '../domain/state.ts'
  import type { SoundName } from '../domain/sounds.ts'
  import { SOUNDS } from '../domain/sounds.ts'
  import { formatTime } from '../domain/duration.ts'
  import type { ClockStats } from '../audio/clock.ts'
  import ClickStats from './ClickStats.svelte'

  let { state, stats }: { state: AppState; stats: ClockStats | null } = $props()
</script>

<div class="drawer">
  <!-- Sound -->
  <section class="group">
    <h2 class="group-title">Sound</h2>
    <div class="row">
      <span class="row-label">Timbre</span>
      <select
        aria-label="Sound"
        value={state.sound}
        onchange={(e) => state.sound = e.currentTarget.value as SoundName}
      >
        {#each SOUNDS as s}
          <option value={s.name}>{s.name}</option>
        {/each}
      </select>
    </div>
    <div class="row">
      <span class="row-label">Volume</span>
      <div class="value-right">
        <input
          class="slider"
          type="range" min="0" max="1" step="0.1"
          value={state.volume}
          oninput={(e) => state.volume = +e.currentTarget.value}
        />
        <span class="val-num">{Math.round(state.volume * 100)}%</span>
      </div>
    </div>
  </section>

  <!-- Timing -->
  <section class="group">
    <h2 class="group-title">Timing</h2>
    <div class="row">
      <span class="row-label">Tempo ramp</span>
      <input class="switch" type="checkbox" aria-label="Tempo ramp"
        checked={state.ramp.active}
        onchange={(e) => state.ramp.active = e.currentTarget.checked}
      />
    </div>
    {#if state.ramp.active}
      <div class="sub">
        <div class="row">
          <span class="row-label">Range</span>
          <div class="value-right">
            <input class="num" type="number" aria-label="Start BPM"
              bind:value={state.ramp.startBpm} min="20" max="300" />
            <span class="arrow">→</span>
            <input class="num" type="number" aria-label="End BPM"
              bind:value={state.ramp.endBpm} min="20" max="300" />
          </div>
        </div>
        <div class="row">
          <span class="row-label">Rate</span>
          <select class="rate" aria-label="Ramp rate"
            value={state.ramp.perBar ? 'per bar' : 'per sec'}
            onchange={(e) => state.ramp.perBar = e.currentTarget.value === 'per bar'}
          >
            <option>per bar</option>
            <option>per sec</option>
          </select>
        </div>
        <div class="row">
          <span class="row-label">Adjust</span>
          <div class="value-right">
            <label class="pair"><span>Step</span>
              <input class="num sm" type="number" bind:value={state.ramp.increment} aria-label="Step" />
            </label>
            <label class="pair"><span>Max</span>
              <input class="num sm" type="number" bind:value={state.ramp.maxBpm} aria-label="Max BPM" />
            </label>
          </div>
        </div>
      </div>
    {/if}

    <div class="row">
      <span class="row-label">Duration limit</span>
      <input class="switch" type="checkbox" aria-label="Duration limit"
        checked={state.duration.active}
        onchange={(e) => state.duration.active = e.currentTarget.checked}
      />
    </div>
    {#if state.duration.active}
      <div class="sub">
        <div class="row">
          <span class="row-label">Length</span>
          <div class="value-right">
            <input class="num" type="number" bind:value={state.duration.value}
              min="1" max="9999" aria-label="Duration" />
            <select class="unit-select" aria-label="Duration unit"
              value={state.duration.unit}
              onchange={(e) => state.duration.unit = e.currentTarget.value as 'bars' | 'sec' | 'min'}
            >
              <option value="bars">bars</option>
              <option value="sec">sec</option>
              <option value="min">min</option>
            </select>
          </div>
        </div>
      </div>
    {/if}
  </section>

  <!-- Mute -->
  <section class="group">
    <h2 class="group-title">Mute</h2>
    <div class="row">
      <span class="row-label">Mute pattern</span>
      <input class="switch" type="checkbox" aria-label="Mute pattern"
        checked={state.mute.active}
        onchange={(e) => state.mute.active = e.currentTarget.checked}
      />
    </div>
    {#if state.mute.active}
      <div class="sub">
        <div class="row">
          <span class="row-label">Pattern</span>
          <div class="value-right">
            <input class="num sm" type="number" bind:value={state.mute.barsOn} aria-label="Bars on" />
            <span class="dim">on</span>
            <input class="num sm" type="number" bind:value={state.mute.barsOff} aria-label="Bars off" />
            <span class="dim">off</span>
          </div>
        </div>
      </div>
    {/if}
  </section>

  <!-- Monitor -->
  <section class="group">
    <h2 class="group-title">Monitor</h2>
    <div class="row">
      <span class="row-label">Elapsed</span>
      <div class="value-right stopwatch">
        <span class="sw-item"><b>{state.elapsedBars}</b> bars</span>
        <span class="sw-item sep"><b>{formatTime(state.elapsedSec)}</b></span>
      </div>
    </div>
    <details class="diag">
      <summary>Click diagnostics</summary>
      <ClickStats {stats} />
    </details>
  </section>
</div>

<style>
  .drawer {
    display: flex; flex-direction: column; gap: 1.25rem;
  }
  .group {
    display: flex; flex-direction: column; gap: 0.6rem;
  }
  .group-title {
    font-size: 0.68rem; text-transform: uppercase; letter-spacing: 0.22em;
    color: #b08d4f; font-weight: 600; margin: 0;
    display: flex; align-items: center; gap: 0.6rem;
  }
  .group-title::after {
    content: ""; flex: 1; height: 1px; background: #2b241b;
  }
  .row {
    display: flex; justify-content: space-between; align-items: center; gap: 0.75rem;
  }
  .row-label {
    font-size: 0.82rem; color: #a3967a;
  }
  .value-right {
    display: flex; align-items: center; gap: 0.5rem; justify-content: flex-end;
  }
  .sub {
    display: flex; flex-direction: column; gap: 0.45rem;
    padding: 0.6rem 0.7rem; margin-left: 0.25rem;
    border-left: 1px solid #322a20; background: #181512; border-radius: 0 6px 6px 0;
  }
  .num, select {
    background: #1c1915; border: 1px solid #3a322a; color: #e8e4da;
    border-radius: 5px; padding: 0.35rem 0.6rem; font-size: 0.9rem;
    font-family: Georgia, 'Times New Roman', serif; text-align: center; width: 74px;
  }
  .num { appearance: textfield; -moz-appearance: textfield; }
  .num.sm { width: 56px; }
  .arrow { color: #6a5f4d; font-size: 0.85rem; }
  .dim { color: #6a5f4d; font-size: 0.7rem; }
  .pair {
    display: flex; align-items: center; gap: 0.4rem;
    font-size: 0.7rem; color: #8a7f6d;
  }
  .slider { flex: 1; max-width: 130px; accent-color: #b3352b; }
  .val-num { font-size: 0.8rem; color: #ece4d2; min-width: 2.6rem; text-align: right; font-variant-numeric: tabular-nums; }
  .rate { width: auto; }
  .unit-select { width: auto; padding-right: 0.4rem; }

  /* classic checkbox switch */
  .switch {
    width: 16px; height: 16px; accent-color: #b3352b; cursor: pointer;
  }

  .stopwatch { gap: 1rem; font-variant-numeric: tabular-nums; }
  .sw-item b { color: #ece4d2; font-weight: 600; }
  .sw-item { color: #8a7f6d; font-size: 0.85rem; }
  .sep b { font-size: 0.95rem; }

  .diag {
    margin-top: 0.15rem; border-top: 1px solid #2b241b; padding-top: 0.5rem;
  }
  .diag summary {
    cursor: pointer; font-size: 0.72rem; letter-spacing: 0.1em;
    text-transform: uppercase; color: #6a5f4d;
  }
  .diag summary:hover { color: #a3967a; }
  .diag[open] summary { color: #8a7f6d; }
  .diag :global(.click-stats) { margin-top: 0.6rem; }
</style>