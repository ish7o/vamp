<script lang="ts">
  import { fly } from 'svelte/transition'
  import { cubicOut } from 'svelte/easing'
  import SubdivisionGlyph from './SubdivisionGlyph.svelte'
  import {
    COMPLEX_DIVISIONS,
    NOTE_DIVISIONS,
    PRIMARY_DIVISION_COUNT,
    type NoteIndex,
  } from '../domain/constants.ts'

  let { noteDivision, onNoteDivisionChange }: {
    noteDivision: NoteIndex
    onNoteDivisionChange: (idx: NoteIndex) => void
  } = $props()

  let pickerOpen = $state(false)

  let complexActive = $derived(noteDivision >= PRIMARY_DIVISION_COUNT)
  let currentDivision = $derived(
    noteDivision >= 0 && noteDivision < NOTE_DIVISIONS.length
      ? NOTE_DIVISIONS[noteDivision]
      : null,
  )

  let pickerGroups = $derived([
    {
      label: 'Common',
      items: NOTE_DIVISIONS.slice(0, PRIMARY_DIVISION_COUNT).map((division, i) => ({
        division,
        index: i,
      })),
    },
    {
      label: 'Complex',
      items: COMPLEX_DIVISIONS.map((division, i) => ({
        division,
        index: PRIMARY_DIVISION_COUNT + i,
      })),
    },
  ])

  function select(idx: NoteIndex) {
    onNoteDivisionChange(idx)
    pickerOpen = false
  }
  function closePicker() {
    pickerOpen = false
  }
</script>

<div class="selector">
  <div class="row">
    <div class="buttons">
      {#each NOTE_DIVISIONS.slice(0, PRIMARY_DIVISION_COUNT) as div, i}
        <button
          class:active={i === noteDivision}
          title={div.label}
          onclick={() => select(i as NoteIndex)}
        >
          <SubdivisionGlyph division={div} />
        </button>
      {/each}
      <button
        class="overflow"
        class:active={complexActive}
        title="More subdivisions"
        aria-label="More subdivisions"
        aria-haspopup="dialog"
        onclick={() => (pickerOpen = true)}
      >
        {#if currentDivision?.complex}
          <SubdivisionGlyph division={currentDivision} />
        {:else}
          <span class="more-dots" aria-hidden="true">&#8943;</span>
        {/if}
      </button>
    </div>
  </div>
</div>

{#if pickerOpen}
  <button type="button" class="picker-overlay" aria-label="Close" onclick={closePicker}></button>
  <div class="picker" transition:fly={{ y: 60, duration: 220, easing: cubicOut }} role="dialog" aria-label="Subdivisions">
    <div class="picker-header">
      <span class="picker-title">Subdivisions</span>
      <button class="picker-close" onclick={closePicker} aria-label="Close">&#215;</button>
    </div>
    {#each pickerGroups as group}
      <div class="picker-group">
        <span class="picker-group-label">{group.label}</span>
        <div class="picker-options">
          {#each group.items as item}
            <button
              class="picker-option"
              class:active={item.index === noteDivision}
              onclick={() => select(item.index as NoteIndex)}
            >
              <SubdivisionGlyph division={item.division} />
              <span class="picker-name">{item.division.label}</span>
              {#if item.division.complex}
                <span class="picker-count">{item.division.perBeat}/beat</span>
              {/if}
            </button>
          {/each}
        </div>
      </div>
    {/each}
  </div>
{/if}

<svelte:window onkeydown={(e) => { if (e.key === 'Escape') closePicker() }} />

<style>
  .selector {
    display: flex; justify-content: center;
  }
  .row {
    display: flex; align-items: center; gap: 0.75rem;
  }
  .buttons { display: flex; gap: 0.3rem; flex-wrap: wrap; }
  .buttons button {
    background: none; border: 1px solid var(--border); color: var(--muted);
    padding: 0.4rem 0.8rem; border-radius: 6px; font-size: 1.1rem;
    font-family: Georgia, 'Times New Roman', serif;
    cursor: pointer; transition: all 0.15s; min-width: 3rem;
    -webkit-user-select: none; user-select: none; touch-action: manipulation;
    -webkit-touch-callout: none;
  }
  .buttons button.active {
    background: var(--accent); border-color: var(--accent); color: var(--on-accent);
  }
  .buttons button:hover { border-color: var(--border-hi); color: var(--text); }

  /* --- overflow / picker --- */
  .picker-overlay {
    position: fixed; inset: 0; z-index: 90;
    background: color-mix(in srgb, var(--bg) 60%, transparent);
    border: none; padding: 0; cursor: pointer;
  }
  .picker {
    position: fixed; left: 0; right: 0; bottom: 0; z-index: 100;
    max-width: 480px; margin: 0 auto;
    display: flex; flex-direction: column; gap: 0.85rem;
    max-height: 70vh; overflow-y: auto;
    background: var(--bg);
    border: 1px solid var(--border); border-bottom: none;
    border-radius: 16px 16px 0 0;
    padding: 1rem 1.25rem calc(1.25rem + env(safe-area-inset-bottom));
    box-shadow: 0 -10px 36px color-mix(in srgb, #000 45%, transparent);
  }
  .picker-header {
    display: flex; align-items: center; justify-content: space-between;
    border-bottom: 1px solid var(--border); padding-bottom: 0.65rem;
  }
  .picker-title {
    font-size: 0.85rem; letter-spacing: 0.16em; text-transform: uppercase;
    color: var(--brass);
  }
  .picker-close {
    background: none; border: none; color: var(--muted); cursor: pointer;
    font-size: 1.25rem; line-height: 1; padding: 0.2rem 0.4rem;
    transition: color 0.15s;
    -webkit-user-select: none; user-select: none; touch-action: manipulation;
    -webkit-touch-callout: none;
  }
  .picker-close:hover { color: var(--text); }
  .picker-group {
    display: flex; flex-direction: column; gap: 0.45rem;
  }
  .picker-group-label {
    font-size: 0.72rem; letter-spacing: 0.12em; text-transform: uppercase;
    color: var(--dim);
  }
  .picker-options {
    display: grid; grid-template-columns: repeat(2, 1fr); gap: 0.4rem;
  }
  .picker-option {
    display: flex; align-items: center; gap: 0.5rem;
    background: none; border: 1px solid var(--border); color: var(--muted);
    font-family: Georgia, 'Times New Roman', serif;
    padding: 0.5rem 0.6rem; border-radius: 7px; cursor: pointer;
    transition: all 0.15s;
    -webkit-user-select: none; user-select: none; touch-action: manipulation;
    -webkit-touch-callout: none;
  }
  .picker-option:hover { border-color: var(--border-hi); color: var(--text); }
  .picker-option.active {
    background: var(--accent); border-color: var(--accent); color: var(--on-accent);
  }
  .picker-name { font-size: 0.85rem; }
  .picker-count {
    margin-left: auto; font-size: 0.68rem; color: var(--dim);
  }
  .picker-option.active .picker-count { color: color-mix(in srgb, var(--on-accent) 70%, transparent); }
</style>