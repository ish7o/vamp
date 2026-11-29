<script lang="ts">
  import { tick } from 'svelte'
  import { slide } from 'svelte/transition'
  import Notice from './Notice.svelte'
  import { motionMs } from './motion.ts'
  import { sortable } from './sortable.ts'
  import { useCtrl } from './ctrl.ts'
  const ctrl = useCtrl()

  let query = $state('')
  // Album whose actions are open (inline, under its row)
  let open = $state<string | null>(null)

  // Albums are reordered only in the full list: a search hides some, so the handles go.
  const searching = $derived(query.trim() !== '')
  let instant = $state(false)
  async function closeActions() {
    if (open === null) return
    instant = true
    open = null
    await tick()
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
    instant = false
  }

  const rows = $derived.by(() => {
    const all = [
      { id: null as string | null, name: 'Loose songs', count: ctrl.view.library.songs.length, titles: ctrl.view.library.songs.map((s) => s.title) },
      ...ctrl.view.albums.map((a) => ({ id: a.id as string | null, name: a.name, count: a.songs.length, titles: a.songs.map((s) => s.title) })),
    ]
    const q = query.trim().toLowerCase()
    if (!q) return all
    return all.filter((r) => r.name.toLowerCase().includes(q) || r.titles.some((t) => t.toLowerCase().includes(q)))
  })

  const cueAlbumId = $derived(ctrl.view.current ? ctrl.view.browsedAlbumId : undefined)
</script>

<div class="bar">
  <input class="text-input" type="search" placeholder="Search albums" aria-label="Search albums" bind:value={query} />
  <button type="button" class="btn" onclick={ctrl.act.newAlbum}>+ New</button>
</div>

<div
  class="list"
  class:searching
  role="list"
  aria-label="Albums"
  use:sortable={{ onMove: (from, to) => ctrl.act.moveAlbum(ctrl.view.albums[from], to), onStart: closeActions, disabled: searching }}
>
  {#each rows as r (r.id ?? 'loose')}
    {@const cur = cueAlbumId !== undefined && cueAlbumId === r.id}
    <div class="row" class:cur role="listitem" data-sort-item={r.id === null ? undefined : ''}>
      <button type="button" class="body" onclick={() => ctrl.act.openAlbum(r.id)}>
        <span class="name">{r.name}</span>
        <span class="count">{r.count} song{r.count === 1 ? '' : 's'}</span>
      </button>
      <button type="button" class="cell load" disabled={r.count === 0} aria-label="Load album {r.name}" onclick={() => ctrl.act.loadAlbum(r.id)}>▶</button>
      {#if r.id !== null}
        <button type="button" class="cell more" aria-expanded={open === r.id} aria-label="Actions for {r.name}" onclick={() => (open = open === r.id ? null : r.id)}>•••</button>
        {#if !searching}
          <button type="button" class="cell sort-handle" data-sort-handle disabled={ctrl.view.albums.length < 2} aria-label="Move {r.name}: drag, or use the up and down arrow keys"></button>
        {/if}
      {:else}
        <span class="cell spacer"></span>
        {#if !searching}<span class="cell spacer"></span>{/if}
      {/if}
    </div>
    {#if r.id !== null && open === r.id}
      {@const album = ctrl.view.albums.find((a) => a.id === r.id)}
      {#if album}
        <div class="actions" transition:slide={{ duration: instant ? 0 : motionMs(150) }}>
          <button type="button" class="btn" disabled={album.songs.length === 0} onclick={() => ctrl.act.shareAlbum(album)}>Share</button>
          <button type="button" class="btn danger" onclick={() => ctrl.act.deleteAlbum(album)}>Delete</button>
        </div>
        <Notice key={`share:${album.id}`} />
      {/if}
    {/if}
  {:else}
    <p class="empty">No albums match “{query.trim()}”. Clear the search to see them all.</p>
  {/each}
</div>

<style>
  .bar { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 6px; }
  .bar .btn { padding: 0 14px; }
  .list { display: flex; flex-direction: column; gap: 4px; }
  .row { display: grid; grid-template-columns: minmax(0, 1fr) calc(var(--hit) * 1.2) calc(var(--hit) * 1.2) var(--hit); border: 1px solid var(--line-hi); background: var(--surface); }
  .searching .row { grid-template-columns: minmax(0, 1fr) calc(var(--hit) * 1.2) calc(var(--hit) * 1.2); }
  /* the album holding the song on the Deck: the run colour */
  .row.cur { border-color: var(--run); box-shadow: inset 4px 0 0 var(--run); }
  .body { min-height: calc(var(--hit) * 1.15); display: flex; flex-direction: column; justify-content: center; gap: 2px; text-align: left; padding: 0 12px; min-width: 0; }
  .name { font-weight: 900; text-transform: uppercase; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .count { font-size: 0.7rem; font-weight: 800; color: var(--dim); }
  .cell { border-left: 1px solid var(--line); font-weight: 900; }
  .load { color: var(--signal); }
  .load:disabled { color: var(--muted); }
  .more { color: var(--dim); letter-spacing: 0.1em; }
  .actions { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; padding: 8px; border: 1px dashed var(--line-hi); }
  .empty { color: var(--dim); padding: 14px; border: 1px dashed var(--line-hi); }
</style>
