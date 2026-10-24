<script lang="ts">
  import type { BeatGrid } from '../domain/beatGrid.ts'
  import type { Pulse } from '../domain/timeSignatures.ts'
  import {
    METER_PRESETS,
    PULSE_NOTES,
    detectPreset,
    formatGroups,
    formatPulse,
    formatTimeSig,
    groupsOf,
    parseGroups,
  } from '../domain/timeSignatures.ts'
  import type { MeterPreset } from '../domain/timeSignatures.ts'

  let {
    grid,
    pulse,
    onPreset,
    onPulse,
    onGroups,
  }: {
    grid: BeatGrid
    pulse: Pulse
    onPreset: (preset: MeterPreset) => void
    onPulse: (pulse: Pulse) => void
    onGroups: (groups: number[]) => void
  } = $props()

  let open = $state(false)
  let groupsDraft = $state('')
  let groupsInvalid = $state(false)

  let groups = $derived(groupsOf(grid))
  let groupsText = $derived(formatGroups(groups))
  let activePreset = $derived(detectPreset(grid, pulse))
  let sig = $derived(formatTimeSig(grid.length, pulse))

  $effect(() => {
    groupsDraft = groupsText
    groupsInvalid = false
  })

  function commitGroups() {
    const parsed = parseGroups(groupsDraft)
    if (!parsed) {
      groupsInvalid = true
      return
    }
    groupsInvalid = false
    onGroups(parsed)
  }
</script>

<div>
  <div class="section-tag">
    Time Signature · {sig}{groups.length > 1 ? ` (${groupsText})` : ''}
  </div>
  <div class="timesig-bar meter-presets" role="group" aria-label="Meter presets">
    {#each METER_PRESETS as preset}
      <button
        type="button"
        class="sig-btn"
        class:active={activePreset === preset}
        onclick={() => onPreset(preset)}
      >{preset.name}</button>
    {/each}
    <button
      type="button"
      class="sig-btn"
      class:active={open || activePreset === null}
      aria-expanded={open}
      onclick={() => (open = !open)}
    >CUSTOM</button>
  </div>

  {#if open}
    <div class="meter-custom">
      <div class="meter-row">
        <span class="meter-label">Pulse (BPM counts)</span>
        <div class="meter-chips" role="group" aria-label="Pulse note value">
          {#each PULSE_NOTES as note}
            <button
              type="button"
              class="macro-pill"
              class:on={pulse.note === note}
              onclick={() => onPulse({ ...pulse, note })}
            >1/{note}</button>
          {/each}
          <button
            type="button"
            class="macro-pill"
            class:on={pulse.dotted}
            aria-pressed={pulse.dotted}
            onclick={() => onPulse({ ...pulse, dotted: !pulse.dotted })}
          >DOTTED</button>
        </div>
      </div>
      <div class="meter-row">
        <label class="meter-label" for="meter-groups">Groups (accents)</label>
        <input
          id="meter-groups"
          class="b-input-num meter-groups"
          class:invalid={groupsInvalid}
          type="text"
          inputmode="text"
          autocomplete="off"
          placeholder="2+2+3"
          bind:value={groupsDraft}
          onblur={commitGroups}
          onkeydown={(e) => { if (e.key === 'Enter') { e.preventDefault(); commitGroups() } }}
        />
      </div>
      <div class="meter-note">
        {formatPulse(pulse)} per beat × {grid.length} beats = {sig}. Groups set where accents fall
        (7 beats as 2+2+3); the sum is the number of beats. Enter 6 for a plain bar of 6.
      </div>
    </div>
  {/if}
</div>

<style>
  .meter-presets {
    flex-wrap: wrap;
  }

  .meter-presets .sig-btn {
    flex: 1 0 20%;
  }

  .meter-custom {
    display: flex;
    flex-direction: column;
    gap: 0.55rem;
    background: var(--b-surface);
    border: 1px solid var(--b-border);
    border-top: none;
    padding: 0.6rem;
  }

  .meter-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    flex-wrap: wrap;
  }

  .meter-label {
    font-size: 0.68rem;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: var(--b-text-subtle);
  }

  .meter-chips {
    display: flex;
    gap: 0.25rem;
    flex-wrap: wrap;
  }

  .meter-chips .macro-pill.on {
    background: #ffffff;
    border-color: #ffffff;
    color: #000000;
  }

  .meter-groups {
    width: 9rem;
    text-align: center;
  }

  .meter-groups.invalid {
    border-color: var(--b-warn);
  }

  .meter-note {
    font-size: 0.66rem;
    color: var(--b-text-dim);
    line-height: 1.4;
  }
</style>
