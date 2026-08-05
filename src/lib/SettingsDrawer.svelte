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
  <div class="control-row">
    <label>Sound
      <select
        value={state.sound}
        onchange={(e) => state.sound = e.currentTarget.value as SoundName}
      >
        {#each SOUNDS as s}
          <option value={s.name}>{s.name}</option>
        {/each}
      </select>
    </label>
  </div>

  <!-- Volume -->
  <div class="control-row">
    <label>Volume
      <input
        type="range" min="0" max="1" step="0.1"
        value={state.volume}
        oninput={(e) => state.volume = +e.currentTarget.value}
      />
    </label>
    <span class="unit">{Math.round(state.volume * 100)}%</span>
  </div>

  <!-- Duration -->
  <div class="control-row">
    <label>Duration limit
      <input type="checkbox" checked={state.duration.active}
        onchange={(e) => state.duration.active = e.currentTarget.checked}
      />
    </label>
  </div>
  {#if state.duration.active}
    <div class="control-row">
      <input type="number" bind:value={state.duration.value} min="1" max="9999" />
      <select
        value={state.duration.unit}
        onchange={(e) => state.duration.unit = e.currentTarget.value as 'bars' | 'sec' | 'min'}
      >
        <option value="bars">bars</option>
        <option value="sec">sec</option>
        <option value="min">min</option>
      </select>
    </div>
  {/if}

  <!-- Stopwatch -->
  <div class="control-row">
    <!-- svelte-ignore a11y_label_has_associated_control -->
    <label>Stopwatch</label>
    <div class="stopwatch">
      <div><span>bars</span><br /><span class="val">{state.elapsedBars}</span></div>
      <div><span>time</span><br /><span class="val">{formatTime(state.elapsedSec)}</span></div>
    </div>
  </div>

  <!-- Click interval self-check -->
  <ClickStats {stats} />

  <!-- Tempo ramp -->
  <div class="control-row">
    <label>Tempo ramp
      <input type="checkbox" checked={state.ramp.active}
        onchange={(e) => state.ramp.active = e.currentTarget.checked}
      />
    </label>
  </div>
  {#if state.ramp.active}
    <div class="control-row">
      <input type="number" bind:value={state.ramp.startBpm} min="20" max="300" />
      <span class="unit">→</span>
      <input type="number" bind:value={state.ramp.endBpm} min="20" max="300" />
      <select
        value={state.ramp.perBar ? 'per bar' : 'per sec'}
        onchange={(e) => state.ramp.perBar = e.currentTarget.value === 'per bar'}
      >
        <option>per bar</option>
        <option>per sec</option>
      </select>
    </div>
    <div class="control-row" style="justify-content:flex-end;gap:0.5rem;">
      <label style="min-width:auto;font-size:0.75rem;">step
        <input type="number" bind:value={state.ramp.increment} style="width:60px;" />
      </label>
      <label style="min-width:auto;font-size:0.75rem;">max
        <input type="number" bind:value={state.ramp.maxBpm} style="width:60px;" />
      </label>
    </div>
  {/if}

  <!-- Mute mode -->
  <div class="control-row">
    <label>Mute mode
      <input type="checkbox" checked={state.mute.active}
        onchange={(e) => state.mute.active = e.currentTarget.checked}
      />
    </label>
  </div>
  {#if state.mute.active}
    <div class="control-row">
      <input type="number" bind:value={state.mute.barsOn} style="width:50px;" />
      <span>bars on</span>
      <input type="number" bind:value={state.mute.barsOff} style="width:50px;" />
      <span>bars off</span>
    </div>
  {/if}
</div>

<style>
  .drawer {
    display: flex; flex-direction: column; gap: 1rem;
  }
  .control-row {
    display: flex; justify-content: space-between; align-items: center; gap: 0.75rem;
  }
  .control-row label {
    font-size: 0.8rem; color: #8a7f6d; min-width: 4rem;
    display: flex; align-items: center; gap: 0.5rem;
  }
  .control-row input[type="number"],
  .control-row select {
    background: #1c1915; border: 1px solid #3a322a; color: #e8e4da;
    border-radius: 6px; padding: 0.4rem 0.75rem; font-size: 0.9rem;
    font-family: Georgia, 'Times New Roman', serif;
    width: 80px; text-align: center;
  }
  .control-row input[type="number"] { -moz-appearance: textfield; appearance: textfield; }
  .control-row input[type="range"] { flex: 1; max-width: 120px; accent-color: #b3352b; }
  .control-row .unit { font-size: 0.75rem; color: #6a5f4d; min-width: 2rem; }
  .control-row .stopwatch {
    display: flex; gap: 1rem; font-size: 1.1rem; font-variant-numeric: tabular-nums;
  }
  .stopwatch span { color: #8a7f6d; font-size: 0.75rem; }
  .stopwatch .val { color: #ece4d2; font-size: 1.2rem; font-weight: 600; }
</style>
