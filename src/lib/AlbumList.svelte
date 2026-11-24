<script lang="ts">
  import { slide } from 'svelte/transition'
  import Notice from './Notice.svelte'
  import { motionMs } from './motion.ts'
  import { useCtrl } from './ctrl.ts'
  const ctrl = useCtrl()

  let query = $state('')
  // Album whose actions are open (inline, under its row)
  let open = $state<string | null>(null)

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

<div class="list" role="list" aria-label="Albums">
  {#each rows as r (r.id ?? 'loose')}
    {@const cur = cueAlbumId !== undefined && cueAlbumId === r.id}
    <div class="row" class:cur role="listitem">
      <button type="button" class="body" onclick={() => ctrl.act.openAlbum(r.id)}>
        <span class="name">{r.name}</span>
        <span class="count">{r.count} song{r.count === 1 ? '' : 's'}</span>
      </button>
      <button type="button" class="cell load" disabled={r.count === 0} aria-label="Load album {r.name}" onclick={() => ctrl.act.loadAlbum(r.id)}>▶</button>
      {#if r.id !== null}
        <button type="button" class="cell more" aria-expanded={open === r.id} aria-label="Actions for {r.name}" onclick={() => (open = open === r.id ? null : r.id)}>•••</button>
      {:else}
        <span class="cell spacer"></span>
      {/if}
    </div>
    {#if r.id !== null && open === r.id}
      {@const album = ctrl.view.albums.find((a) => a.id === r.id)}
      {#if album}
        <div class="actions" transition:slide={{ duration: motionMs(150) }}>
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
  .row { display: grid; grid-template-columns: minmax(0, 1fr) calc(var(--hit) * 1.2) calc(var(--hit) * 1.2); border: 1px solid var(--line-hi); background: var(--surface); }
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
