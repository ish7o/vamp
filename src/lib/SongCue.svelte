<script lang="ts">
  import type { Song } from '../domain/library.ts'
  import { formatTimeSig } from '../domain/timeSignatures.ts'

  let {
    albumName,
    position,
    total,
    current,
    prev,
    next,
    wrapsPrev = false,
    wrapsNext = false,
    onPrev,
    onNext,
  }: {
    albumName: string
    /** 1-based index of the loaded song in the list; 0 when none is loaded. */
    position: number
    total: number
    current: Song | null
    prev: Song | null
    next: Song | null
    /** Previous/next jump around the end of the list. */
    wrapsPrev?: boolean
    wrapsNext?: boolean
    onPrev: () => void
    onNext: () => void
  } = $props()

  const spec = (song: Song) => `${song.bpm} · ${formatTimeSig(song.grid.length, song.pulse)}`
</script>

<div class="cue" role="group" aria-label="Song cue">
  <div class="cue-head">
    <span class="cue-album">{albumName}</span>
    <span class="cue-pos">{position > 0 ? `${position} / ${total}` : `${total} songs`}</span>
  </div>

  <div class="cue-now">
    <span class="cue-title" class:empty={!current}>{current ? current.title : 'NO SONG LOADED'}</span>
    {#if current}<span class="cue-spec">{spec(current)}</span>{/if}
  </div>

  <div class="cue-nav">
    <button type="button" class="cue-tile prev" disabled={!prev} onclick={onPrev} title="Previous song (← or PageUp)">
      <span class="cue-dir">&#9664; PREV{wrapsPrev ? ' ↻' : ''}</span>
      <span class="cue-tile-title">{prev ? prev.title : '—'}</span>
      <span class="cue-tile-spec">{prev ? spec(prev) : ''}</span>
    </button>
    <button type="button" class="cue-tile next" disabled={!next} onclick={onNext} title="Next song (→ or PageDown)">
      <span class="cue-dir">NEXT{wrapsNext ? ' ↻' : ''} &#9654;</span>
      <span class="cue-tile-title">{next ? next.title : '—'}</span>
      <span class="cue-tile-spec">{next ? spec(next) : ''}</span>
    </button>
  </div>
</div>

<style>
  .cue {
    display: flex;
    flex-direction: column;
    background: var(--b-surface);
    border: 2px solid var(--b-border-hi);
    flex-shrink: 0;
  }

  .cue-head {
    display: flex;
    justify-content: space-between;
    gap: 0.5rem;
    padding: 0.4rem 0.7rem;
    border-bottom: 1px solid var(--b-border);
    font-size: 0.66rem;
    font-weight: 800;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--b-text-subtle);
  }

  .cue-album {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .cue-pos {
    color: var(--b-text-dim);
    white-space: nowrap;
    font-variant-numeric: tabular-nums;
  }

  .cue-now {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 0.75rem;
    padding: 0.55rem 0.7rem 0.6rem;
  }

  .cue-title {
    font-size: 1.15rem;
    font-weight: 900;
    color: var(--b-signal-hi);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .cue-title.empty {
    color: var(--b-text-muted);
  }

  .cue-spec {
    font-size: 0.85rem;
    font-weight: 900;
    color: var(--b-signal);
    white-space: nowrap;
    font-variant-numeric: tabular-nums;
  }

  .cue-nav {
    display: grid;
    grid-template-columns: 1fr 1fr;
    border-top: 1px solid var(--b-border);
  }

  .cue-tile {
    display: flex;
    flex-direction: column;
    gap: 0.1rem;
    min-width: 0;
    padding: 0.5rem 0.7rem;
    background: none;
    border: none;
    color: var(--b-text);
    font-family: var(--mono);
    cursor: pointer;
    text-align: left;
    transition: background 0.1s;
  }

  .cue-tile.next {
    text-align: right;
    border-left: 1px solid var(--b-border);
  }

  .cue-tile:hover:not(:disabled) {
    background: var(--b-surface-alt);
  }

  .cue-tile:active:not(:disabled) {
    background: color-mix(in srgb, var(--b-signal) 14%, var(--b-surface));
  }

  .cue-tile:disabled {
    cursor: default;
    opacity: 0.4;
  }

  .cue-dir {
    font-size: 0.62rem;
    font-weight: 900;
    letter-spacing: 0.1em;
    color: var(--b-signal);
  }

  .cue-tile-title {
    font-size: 0.82rem;
    font-weight: 800;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .cue-tile-spec {
    font-size: 0.68rem;
    font-weight: 700;
    color: var(--b-text-dim);
    font-variant-numeric: tabular-nums;
    min-height: 1em;
  }
</style>
