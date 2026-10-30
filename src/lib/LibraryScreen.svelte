<script lang="ts">
  import { meterLabel } from '../domain/timeSignatures.ts'
  import SharedInbox from './SharedInbox.svelte'
  import { useCtrl } from './ctrl.ts'
  const ctrl = useCtrl()

  // Song whose actions are open (inline, under its row)
  let open = $state<string | null>(null)

  const album = $derived(ctrl.view.albums.find((a) => a.id === ctrl.view.browsedAlbumId) ?? null)
  const songs = $derived(ctrl.view.browsedSongs)
  const looseCount = $derived(ctrl.view.library.songs.length)

  function load(songId: string) {
    const song = songs.find((s) => s.id === songId)
    if (!song) return
    ctrl.act.loadSong(song, ctrl.view.browsedAlbumId)
    ctrl.act.setTab('deck')
  }
</script>

<div class="screen">
  <SharedInbox />

  <div>
    <div class="section-tag">Albums</div>
    <div class="chips" role="group" aria-label="Albums">
      <button type="button" class="btn album" class:on={ctrl.view.browsedAlbumId === null} aria-pressed={ctrl.view.browsedAlbumId === null} onclick={() => ctrl.act.selectAlbum(null)}>
        <span>Loose songs</span><small>{looseCount}</small>
      </button>
      {#each ctrl.view.albums as a (a.id)}
        <button type="button" class="btn album" class:on={ctrl.view.browsedAlbumId === a.id} aria-pressed={ctrl.view.browsedAlbumId === a.id} onclick={() => ctrl.act.selectAlbum(a.id)}>
          <span>{a.name}</span><small>{a.songs.length}</small>
        </button>
      {/each}
      <button type="button" class="btn" onclick={ctrl.act.newAlbum}>+ New album</button>
    </div>
    {#if album}
      <div class="row3">
        <button type="button" class="btn" onclick={() => ctrl.act.renameAlbum(album)}>Rename</button>
        <button type="button" class="btn" disabled={album.songs.length === 0} onclick={() => ctrl.act.shareAlbum(album)}>Share</button>
        <button type="button" class="btn danger" onclick={() => ctrl.act.deleteAlbum(album)}>Delete</button>
      </div>
    {/if}
  </div>

  <div>
    <div class="section-tag">Songs <span class="val">tap one to load it</span></div>
    <div class="songs" role="list">
      {#each songs as song, i (song.id)}
        {@const current = song.id === ctrl.state.activeSongId}
        <div class="song" class:cur={current} role="listitem">
          <button type="button" class="load" onclick={() => load(song.id)}>
            <span class="ix">{String(i + 1).padStart(2, '0')}</span>
            <span class="t">{song.title}</span>
            <span class="s">{song.bpm} · {meterLabel(song.grid, song.meterName)}</span>
          </button>
          <button type="button" class="more" aria-expanded={open === song.id} aria-label="Actions for {song.title}" onclick={() => (open = open === song.id ? null : song.id)}>•••</button>
        </div>
        {#if open === song.id}
          <div class="actions">
            <div class="row5">
              <button type="button" class="btn" disabled={i === 0} aria-label="Move up" onclick={() => ctrl.act.moveSongBy(song, -1)}>↑</button>
              <button type="button" class="btn" disabled={i === songs.length - 1} aria-label="Move down" onclick={() => ctrl.act.moveSongBy(song, 1)}>↓</button>
              <button type="button" class="btn" onclick={() => ctrl.act.renameSong(song)}>Rename</button>
              <button type="button" class="btn" onclick={() => ctrl.act.shareSong(song)}>Share</button>
              <button type="button" class="btn danger" onclick={() => ctrl.act.deleteSong(song)}>Delete</button>
            </div>
            {#if current && ctrl.view.modified}
              <button type="button" class="btn primary wide" onclick={ctrl.act.updateSong}>Update with the current setup</button>
            {/if}
            <div class="lbl">Move to</div>
            <div class="chips">
              {#if ctrl.view.browsedAlbumId !== null}
                <button type="button" class="btn" onclick={() => ctrl.act.moveSongTo(song, null)}>Loose songs</button>
              {/if}
              {#each ctrl.view.albums.filter((a) => a.id !== ctrl.view.browsedAlbumId) as a (a.id)}
                <button type="button" class="btn" onclick={() => ctrl.act.moveSongTo(song, a.id)}>{a.name}</button>
              {/each}
              {#if ctrl.view.browsedAlbumId === null && ctrl.view.albums.length === 0}
                <span class="hint">Create an album first.</span>
              {/if}
            </div>
          </div>
        {/if}
      {:else}
        <p class="empty">No songs here yet. Set up the metronome, then save it below.</p>
      {/each}
    </div>
  </div>

  <button type="button" class="btn primary wide save" onclick={ctrl.act.saveSong}>Save the current setup as a song</button>
</div>

<style>
  .album { justify-content: space-between; gap: 8px; text-align: left; }
  .album small { opacity: 0.7; font-weight: 700; }
  .album span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 12em; }
  .row3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; margin-top: 6px; }
  .row5 { display: grid; grid-template-columns: var(--hit) var(--hit) minmax(0, 1.3fr) minmax(0, 1.1fr) minmax(0, 1.1fr); gap: 4px; }
  .songs { display: flex; flex-direction: column; gap: 4px; }
  .song { display: grid; grid-template-columns: minmax(0, 1fr) calc(var(--hit) * 1.2); border: 1px solid var(--line-hi); background: var(--surface); }
  .song.cur { border-color: var(--signal); box-shadow: inset 4px 0 0 var(--signal); }
  .load { min-height: calc(var(--hit) * 1.15); display: grid; grid-template-columns: 2.2em minmax(0, 1fr) auto; align-items: center; gap: 6px; text-align: left; padding: 0 10px; }
  .ix { color: var(--dim); font-weight: 800; font-size: 0.8rem; }
  .t { font-weight: 900; text-transform: uppercase; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .s { color: var(--signal); font-weight: 800; font-size: 0.8rem; white-space: nowrap; font-variant-numeric: tabular-nums; }
  .more { border-left: 1px solid var(--line); font-weight: 900; color: var(--dim); letter-spacing: 0.1em; }
  .actions { display: flex; flex-direction: column; gap: 6px; padding: 8px; border: 1px dashed var(--line-hi); margin-bottom: 2px; }
  .lbl { font-size: 0.65rem; font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase; color: var(--dim); }
  .empty { color: var(--dim); padding: 14px; border: 1px dashed var(--line-hi); }
  .save { flex: none; }
</style>
