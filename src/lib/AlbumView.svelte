<script lang="ts">
  import { tick } from 'svelte'
  import { slide } from 'svelte/transition'
  import { meterLabel } from '../domain/timeSignatures.ts'
  import { BPM_MAX, BPM_MIN } from '../domain/bpm.ts'
  import { MAX_NOTES_LENGTH } from '../domain/library.ts'
  import Notice from './Notice.svelte'
  import Stepper from './Stepper.svelte'
  import { motionMs } from './motion.ts'
  import { sortable } from './sortable.ts'
  import { useCtrl } from './ctrl.ts'
  const ctrl = useCtrl()

  // Song whose actions are open (inline, under its row)
  let open = $state<string | null>(null)
  let albumActions = $state(false)

  const album = $derived(ctrl.view.albums.find((a) => a.id === ctrl.view.browsedAlbumId) ?? null)
  const albumId = $derived(ctrl.view.browsedAlbumId)
  const songs = $derived(ctrl.view.browsedSongs)

  let name = $state('')
  $effect(() => { name = album?.name ?? '' })

  function selectAll(e: FocusEvent) {
    const el = e.currentTarget as HTMLInputElement
    el.select()
    el.setSelectionRange(0, el.value.length)
  }

  function commitName() {
    if (!album) return
    const next = name.trim()
    if (!next) name = album.name
    else ctrl.act.renameAlbumTo(album, next)
  }

  function nameKey(e: KeyboardEvent) {
    if (e.key === 'Enter') (e.currentTarget as HTMLInputElement).blur()
    else if (e.key === 'Escape') {
      name = album?.name ?? ''
      ;(e.currentTarget as HTMLInputElement).blur()
    }
  }

  // A drag closes an open actions panel at once, so the rows are measured without it.
  let instant = $state(false)
  async function closeActions() {
    if (open === null) return
    instant = true
    open = null
    await tick()
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
    instant = false
  }

  function load(songId: string) {
    const song = songs.find((s) => s.id === songId)
    if (!song) return
    ctrl.act.loadSong(song, albumId)
    ctrl.act.setTab('deck')
  }
</script>

<div class="head">
  <button type="button" class="cell back" aria-label="Back to albums" onclick={ctrl.act.closeAlbum}>←</button>
  {#if album}
    <input
      class="name"
      aria-label="Album name"
      maxlength="60"
      bind:value={name}
      onfocus={selectAll}
      onblur={commitName}
      onkeydown={nameKey}
    />
  {:else}
    <span class="name fixed">Loose songs</span>
  {/if}
  <button type="button" class="cell load" disabled={songs.length === 0} aria-label="Load album {album?.name ?? 'Loose songs'}" onclick={() => ctrl.act.loadAlbum(albumId)}>▶</button>
  {#if album}
    <button type="button" class="cell more" aria-expanded={albumActions} aria-label="Actions for this album" onclick={() => (albumActions = !albumActions)}>•••</button>
  {/if}
</div>
{#if album && albumActions}
  <div class="actions two" transition:slide={{ duration: motionMs(150) }}>
    <button type="button" class="btn" disabled={album.songs.length === 0} onclick={() => ctrl.act.shareAlbum(album)}>Share</button>
    <button type="button" class="btn danger" onclick={() => ctrl.act.deleteAlbum(album)}>Delete</button>
  </div>
  <Notice key={`share:${album.id}`} />
{/if}

<div>
  <div class="section-tag">Songs <span class="val">tap one to load it</span></div>
  <div class="songs" role="list" use:sortable={{ onMove: (from, to) => ctrl.act.moveSong(songs[from], to), onStart: closeActions }}>
    {#each songs as song, i (song.id)}
      {@const current = song.id === ctrl.state.activeSongId}
      <div class="song" class:cur={current} role="listitem" data-sort-item>
        <button type="button" class="loadsong" onclick={() => load(song.id)}>
          <span class="ix">{String(i + 1).padStart(2, '0')}</span>
          <span class="t">{song.title}</span>
          <span class="s">{song.bpm} · {meterLabel(song.grid, song.meterName, ctrl.state.presets)}{song.bestBpm === undefined ? '' : ` · best ${song.bestBpm}`}</span>
        </button>
        <button type="button" class="more" aria-expanded={open === song.id} aria-label="Actions for {song.title}" onclick={() => (open = open === song.id ? null : song.id)}>•••</button>
        <button type="button" class="sort-handle" data-sort-handle disabled={songs.length < 2} aria-label="Move {song.title}: drag, or use the up and down arrow keys"></button>
      </div>
      {#if open === song.id}
        <div class="actions" transition:slide={{ duration: instant ? 0 : motionMs(150) }}>
          <div class="row3">
            <button type="button" class="btn" onclick={() => ctrl.act.renameSong(song)}>Rename</button>
            <button type="button" class="btn" onclick={() => ctrl.act.shareSong(song)}>Share</button>
            <button type="button" class="btn danger" onclick={() => ctrl.act.deleteSong(song)}>Delete</button>
          </div>
          <Notice key={`share:${song.id}`} />
          {#if current && ctrl.view.modified}
            <button type="button" class="btn primary wide" onclick={ctrl.act.updateSong}>Update with the current setup</button>
          {/if}
          <div class="lbl">Best tempo</div>
          {#if song.bestBpm === undefined}
            <button type="button" class="btn wide" onclick={() => ctrl.act.setSongBest(song, ctrl.view.rampStartBpm)}>Use the current tempo ({ctrl.view.rampStartBpm} BPM)</button>
          {:else}
            <Stepper label="Best tempo of {song.title}" value={song.bestBpm} min={BPM_MIN} max={BPM_MAX} unit="BPM" onChange={(v) => ctrl.act.setSongBest(song, v)} />
            <div class="row2">
              <button type="button" class="btn" onclick={() => ctrl.act.setSongBest(song, ctrl.view.rampStartBpm)}>Use the current tempo</button>
              <button type="button" class="btn" onclick={() => ctrl.act.setSongBest(song, null)}>Clear</button>
            </div>
          {/if}
          <label class="lbl" for="notes-{song.id}">Notes</label>
          <textarea
            id="notes-{song.id}"
            class="notes"
            rows="3"
            maxlength={MAX_NOTES_LENGTH}
            placeholder="Only on this device and in backups, never in share links."
            value={song.notes ?? ''}
            onblur={(e) => ctrl.act.setSongNotes(song, e.currentTarget.value)}
          ></textarea>
          <div class="lbl">Move to</div>
          <div class="chips">
            {#if albumId !== null}
              <button type="button" class="btn" onclick={() => ctrl.act.moveSongTo(song, null)}>Loose songs</button>
            {/if}
            {#each ctrl.view.albums.filter((a) => a.id !== albumId) as a (a.id)}
              <button type="button" class="btn" onclick={() => ctrl.act.moveSongTo(song, a.id)}>{a.name}</button>
            {/each}
            {#if albumId === null && ctrl.view.albums.length === 0}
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

<style>
  .head { display: grid; grid-template-columns: calc(var(--hit) * 1.1) minmax(0, 1fr) calc(var(--hit) * 1.1) auto; border: 2px solid var(--line-hi); background: var(--surface); }
  .head:not(:has(.more)) { grid-template-columns: calc(var(--hit) * 1.1) minmax(0, 1fr) calc(var(--hit) * 1.1); }
  .cell { min-height: calc(var(--hit) * 1.15); font-weight: 900; }
  .back { border-right: 1px solid var(--line); font-size: 1.2rem; }
  .load { border-left: 1px solid var(--line); color: var(--signal); }
  .load:disabled { color: var(--muted); }
  .head .more { border-left: 1px solid var(--line); color: var(--dim); letter-spacing: 0.1em; padding: 0 12px; min-width: calc(var(--hit) * 1.1); }
  .name { min-width: 0; padding: 0 12px; background: transparent; border: 0; outline: 0; color: var(--text); font: inherit; font-weight: 900; text-transform: uppercase; text-overflow: ellipsis; }
  .name:focus { background: var(--bg); box-shadow: inset 0 -3px 0 var(--signal); }
  .name.fixed { display: flex; align-items: center; }
  .actions { display: flex; flex-direction: column; gap: 6px; padding: 8px; border: 1px dashed var(--line-hi); margin-bottom: 2px; }
  .actions.two { display: grid; grid-template-columns: 1fr 1fr; margin: 0; }
  .row3 { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 4px; }
  .row2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 4px; }
  .notes { width: 100%; resize: vertical; padding: 8px 10px; background: var(--bg); border: 1px solid var(--line-hi); border-radius: 0; outline: 0; font-size: 0.85rem; line-height: 1.4; }
  .notes:focus { box-shadow: inset 0 -3px 0 var(--signal); }
  .notes::placeholder { color: var(--muted); }
  .songs { display: flex; flex-direction: column; gap: 4px; }
  .song { display: grid; grid-template-columns: minmax(0, 1fr) calc(var(--hit) * 1.2) var(--hit); border: 1px solid var(--line-hi); background: var(--surface); }
  .song .sort-handle { border-left: 1px solid var(--line); }
  /* the song on the Deck: the run colour */
  .song.cur { border-color: var(--run); box-shadow: inset 4px 0 0 var(--run); }
  .loadsong { min-height: calc(var(--hit) * 1.15); display: grid; grid-template-columns: 2.2em minmax(0, 1fr) auto; align-items: center; gap: 6px; text-align: left; padding: 0 10px; }
  .ix { color: var(--dim); font-weight: 800; font-size: 0.8rem; }
  .t { font-weight: 900; text-transform: uppercase; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .s { color: var(--signal); font-weight: 800; font-size: 0.8rem; white-space: nowrap; font-variant-numeric: tabular-nums; }
  .song .more { border-left: 1px solid var(--line); font-weight: 900; color: var(--dim); letter-spacing: 0.1em; }
  .lbl { font-size: 0.65rem; font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase; color: var(--dim); }
  .empty { color: var(--dim); padding: 14px; border: 1px dashed var(--line-hi); }
  .save { flex: none; }
</style>
