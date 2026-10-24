<script lang="ts">
  import type { SongDestination } from '../domain/library.ts'
  import { formatTimeSig } from '../domain/timeSignatures.ts'
  import type { SharedPayload } from '../storage/share.ts'

  let {
    payload,
    albums,
    onSaveSong,
    onSaveAlbum,
    onLoadOnly,
    onDismiss,
  }: {
    payload: SharedPayload
    albums: { id: string; name: string }[]
    onSaveSong: (destination: SongDestination) => void
    onSaveAlbum: () => void
    onLoadOnly: () => void
    onDismiss: () => void
  } = $props()

  let dialogEl: HTMLDialogElement | undefined = $state()
  // 'loose' | 'new' | album id
  let choice = $state('loose')
  let newAlbumName = $state('')

  $effect(() => {
    if (dialogEl && !dialogEl.open) dialogEl.showModal()
  })

  function saveSong() {
    if (choice === 'loose') onSaveSong({ kind: 'loose' })
    else if (choice === 'new') {
      const fallback = payload.kind === 'song' ? payload.song.title : ''
      onSaveSong({ kind: 'new-album', name: newAlbumName.trim() || fallback })
    } else onSaveSong({ kind: 'album', albumId: choice })
  }
</script>

<dialog bind:this={dialogEl} class="share-dialog" oncancel={onDismiss} aria-labelledby="share-title">
  {#if payload.kind === 'song'}
    <h2 id="share-title" class="share-title">Shared song</h2>
    <div class="share-card">
      <span class="share-name">{payload.song.title}</span>
      <span class="share-spec">
        {payload.song.bpm} BPM · {formatTimeSig(payload.song.grid.length, payload.song.pulse)}
      </span>
    </div>

    <label class="share-label" for="share-dest">Save to</label>
    <select id="share-dest" class="album-selector share-select" bind:value={choice}>
      <option value="loose">No album (keep it with the loose songs)</option>
      {#each albums as album}
        <option value={album.id}>Album: {album.name}</option>
      {/each}
      <option value="new">+ New album with this song…</option>
    </select>

    {#if choice === 'new'}
      <input
        class="b-input-num share-input"
        type="text"
        maxlength="60"
        placeholder={payload.song.title}
        aria-label="New album name"
        bind:value={newAlbumName}
      />
    {/if}

    <div class="action-bar">
      <button type="button" class="b-btn primary" onclick={saveSong}>SAVE</button>
      <button type="button" class="b-btn" onclick={onLoadOnly}>LOAD ONLY</button>
      <button type="button" class="b-btn" onclick={onDismiss}>DISMISS</button>
    </div>
  {:else}
    <h2 id="share-title" class="share-title">Shared album</h2>
    <div class="share-card">
      <span class="share-name">{payload.album.name}</span>
      <span class="share-spec">{payload.album.songs.length} songs</span>
    </div>
    <ul class="share-songs">
      {#each payload.album.songs.slice(0, 12) as song}
        <li>
          <span>{song.title}</span>
          <span>{song.bpm} · {formatTimeSig(song.grid.length, song.pulse)}</span>
        </li>
      {/each}
      {#if payload.album.songs.length > 12}
        <li class="share-more">+ {payload.album.songs.length - 12} more</li>
      {/if}
    </ul>
    <div class="action-bar">
      <button type="button" class="b-btn primary" onclick={onSaveAlbum}>ADD TO LIBRARY</button>
      <button type="button" class="b-btn" onclick={onDismiss}>DISMISS</button>
    </div>
  {/if}
</dialog>

<style>
  .share-dialog {
    margin: auto;
    width: min(92vw, 28rem);
    background: var(--b-surface);
    color: var(--b-text);
    border: 2px solid var(--b-border-bright);
    padding: 1rem;
    font-family: var(--mono);
  }

  .share-dialog[open] {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
  }

  .share-dialog::backdrop {
    background: rgb(0 0 0 / 0.75);
  }

  .share-title {
    font-size: 0.75rem;
    font-weight: 900;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    color: var(--b-signal);
  }

  .share-card {
    display: flex;
    justify-content: space-between;
    gap: 0.75rem;
    align-items: baseline;
    border: 1px solid var(--b-border-hi);
    padding: 0.65rem 0.75rem;
  }

  .share-name {
    font-weight: 900;
    overflow-wrap: anywhere;
  }

  .share-spec {
    color: var(--b-signal);
    font-weight: 900;
    white-space: nowrap;
  }

  .share-label {
    font-size: 0.68rem;
    font-weight: 800;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--b-text-subtle);
  }

  .share-select {
    max-width: none;
    width: 100%;
    text-transform: none;
  }

  .share-input {
    width: 100%;
    text-align: left;
  }

  .share-songs {
    list-style: none;
    display: flex;
    flex-direction: column;
    gap: 0.2rem;
    max-height: 40vh;
    overflow-y: auto;
    font-size: 0.8rem;
  }

  .share-songs li {
    display: flex;
    justify-content: space-between;
    gap: 0.75rem;
    padding: 0.3rem 0.5rem;
    border-bottom: 1px solid var(--b-border);
  }

  .share-songs li span:last-child {
    color: var(--b-text-dim);
    white-space: nowrap;
  }

  .share-more {
    color: var(--b-text-dim);
  }
</style>
