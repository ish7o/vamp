<script lang="ts">
  import { NOTE_DIVISIONS, type NoteIndex } from '../domain/constants.ts'

  let { noteDivision, onNoteDivisionChange }: {
    noteDivision: NoteIndex
    onNoteDivisionChange: (idx: NoteIndex) => void
  } = $props()
</script>

<div class="selector">
  <div class="row">
    <div class="buttons">
      {#each NOTE_DIVISIONS as div, i}
        <button
          class:active={i === noteDivision}
          title={div.label}
          onclick={() => onNoteDivisionChange(i as NoteIndex)}
        >
          {div.glyph}
        </button>
      {/each}
    </div>
  </div>
</div>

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
  }
  .buttons button.active {
    background: var(--accent); border-color: var(--accent); color: var(--on-accent);
  }
  .buttons button:hover { border-color: var(--border-hi); color: var(--text); }
</style>
