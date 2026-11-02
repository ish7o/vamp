<script lang="ts">
  import { meterLabel } from '../domain/timeSignatures.ts'
  import { useCtrl } from './ctrl.ts'
  const ctrl = useCtrl()

  // 'loose' | 'new' | an album id
  let choice = $state('loose')
  let newName = $state('')

  const payload = $derived(ctrl.ui.shared)

  function saveSong() {
    if (choice === 'loose') ctrl.act.acceptShared({ kind: 'loose' })
    else if (choice === 'new') ctrl.act.acceptShared({ kind: 'new-album', name: newName.trim() || (payload?.kind === 'song' ? payload.song.title : 'NEW ALBUM') })
    else ctrl.act.acceptShared({ kind: 'album', albumId: choice })
  }
</script>

{#if payload}
  <section class="panel inbox" aria-label="Shared with you">
    <h2>Shared with you</h2>
    {#if payload.kind === 'song'}
      <div class="what">
        <b>{payload.song.title}</b>
        <span>{payload.song.bpm} BPM · {meterLabel(payload.song.grid, payload.song.meterName, ctrl.state.presets)}</span>
      </div>
      <div class="lbl">Save to</div>
      <div class="chips">
        <button type="button" class="btn" class:on={choice === 'loose'} aria-pressed={choice === 'loose'} onclick={() => (choice = 'loose')}>Loose songs</button>
        {#each ctrl.view.albums as a (a.id)}
          <button type="button" class="btn" class:on={choice === a.id} aria-pressed={choice === a.id} onclick={() => (choice = a.id)}>{a.name}</button>
        {/each}
        <button type="button" class="btn" class:on={choice === 'new'} aria-pressed={choice === 'new'} onclick={() => (choice = 'new')}>+ New album</button>
      </div>
      {#if choice === 'new'}
        <input class="text-input" type="text" maxlength="60" placeholder={payload.song.title} aria-label="New album name" bind:value={newName} />
      {/if}
      <div class="actions">
        <button type="button" class="btn primary" onclick={saveSong}>Save</button>
        <button type="button" class="btn" onclick={ctrl.act.loadSharedOnly}>Load only</button>
        <button type="button" class="btn" onclick={ctrl.act.dismissShared}>Dismiss</button>
      </div>
    {:else}
      <div class="what">
        <b>{payload.album.name}</b>
        <span>{payload.album.songs.length} song{payload.album.songs.length === 1 ? '' : 's'}</span>
      </div>
      <ul>
        {#each payload.album.songs.slice(0, 8) as s (s.id)}
          <li><span>{s.title}</span><span>{s.bpm} BPM</span></li>
        {/each}
        {#if payload.album.songs.length > 8}<li class="more">+ {payload.album.songs.length - 8} more</li>{/if}
      </ul>
      <div class="actions two">
        <button type="button" class="btn primary" onclick={() => ctrl.act.acceptShared({ kind: 'loose' })}>Add to library</button>
        <button type="button" class="btn" onclick={ctrl.act.dismissShared}>Dismiss</button>
      </div>
    {/if}
  </section>
{/if}

<style>
  .inbox { border: 2px solid var(--signal); }
  .what { display: flex; justify-content: space-between; align-items: baseline; gap: 10px; }
  .what b { font-size: 1.05rem; text-transform: uppercase; }
  .what span { color: var(--signal); font-weight: 800; white-space: nowrap; font-size: 0.8rem; }
  .lbl { font-size: 0.7rem; font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase; color: var(--dim); }
  .actions { display: grid; grid-template-columns: 1.4fr 1fr 1fr; gap: 6px; }
  .actions.two { grid-template-columns: 1.6fr 1fr; }
  ul { list-style: none; display: flex; flex-direction: column; font-size: 0.8rem; }
  li { display: flex; justify-content: space-between; gap: 10px; padding: 6px 0; border-bottom: 1px solid var(--line); }
  li span:last-child { color: var(--dim); white-space: nowrap; }
  li.more { color: var(--dim); }
</style>
