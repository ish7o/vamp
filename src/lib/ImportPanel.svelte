<script lang="ts">
  import { onMount } from 'svelte'
  import { slide } from 'svelte/transition'
  import type { Album, MergePlan, Song } from '../domain/library.ts'
  import type { BackupData } from '../storage/backup.ts'
  import { motionMs } from './motion.ts'
  import { useCtrl } from './ctrl.ts'
  const ctrl = useCtrl()

  // Inline in Settings → Backup: pick what of a pasted backup to add. Everything starts picked.
  let { data }: { data: BackupData } = $props()

  type Choice = 'merge' | 'replace' | 'rename'
  // Ids switched off: songs, and albums (an album is off when it is, or when all its songs are).
  let off = $state<string[]>([])
  let open = $state<string[]>([])
  let choice = $state<Record<string, Choice>>({})
  let names = $state<Record<string, string>>({})

  const loose = $derived(data.library.songs)
  const albums = $derived(data.library.albums)
  const songCount = $derived(loose.length + albums.reduce((n, a) => n + a.songs.length, 0))

  const isOn = (id: string) => !off.includes(id)
  const looseOn = $derived(loose.some((s) => isOn(s.id)))
  const albumOn = (a: Album) => isOn(a.id) && (a.songs.length === 0 || a.songs.some((s) => isOn(s.id)))
  const pickedIn = (songs: Song[]) => songs.filter((s) => isOn(s.id)).length

  function setOff(ids: string[], value: boolean) {
    off = value ? [...new Set([...off, ...ids])] : off.filter((id) => !ids.includes(id))
  }
  function toggleLoose() {
    setOff(loose.map((s) => s.id), looseOn)
  }
  function toggleAlbum(a: Album) {
    setOff([a.id, ...a.songs.map((s) => s.id)], albumOn(a))
  }
  function toggleSong(a: Album | null, s: Song) {
    setOff([s.id], isOn(s.id))
    // an album follows its songs: off once none is picked, on again with the first one
    if (a) setOff([a.id], !a.songs.some((x) => isOn(x.id)))
  }
  function fold(key: string) {
    open = open.includes(key) ? open.filter((k) => k !== key) : [...open, key]
  }

  // An album whose name is already in the library asks what to do with it.
  const existing = $derived(new Set(ctrl.view.albums.map((a) => a.name)))
  const clashes = (a: Album) => existing.has(a.name)
  const choiceOf = (a: Album): Choice => choice[a.id] ?? 'merge'
  const nameOf = (a: Album) => names[a.id] ?? a.name

  // A new name must be free: not in the library, nor used by another album coming in.
  function nameProblem(a: Album): string | null {
    if (!albumOn(a) || !clashes(a) || choiceOf(a) !== 'rename') return null
    const name = nameOf(a).trim()
    if (!name) return 'Type a name for the album.'
    if (existing.has(name)) return 'An album with this name already exists.'
    const others = albums.filter((o) => o.id !== a.id && albumOn(o)).map((o) => (clashes(o) && choiceOf(o) === 'rename' ? nameOf(o).trim() : o.name))
    if (others.includes(name)) return 'Another album here has this name.'
    return null
  }

  const plan = $derived<MergePlan>({
    looseSongIds: loose.filter((s) => isOn(s.id)).map((s) => s.id),
    albums: albums.filter(albumOn).map((a) => {
      const songIds = a.songs.filter((s) => isOn(s.id)).map((s) => s.id)
      if (!clashes(a)) return { id: a.id, songIds, action: 'add' as const }
      const c = choiceOf(a)
      return c === 'rename' ? { id: a.id, songIds, action: 'add' as const, name: nameOf(a).trim() } : { id: a.id, songIds, action: c }
    }),
  })
  const blocked = $derived(albums.some((a) => nameProblem(a) !== null))
  const empty = $derived(plan.looseSongIds.length === 0 && plan.albums.length === 0)

  const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`
  const CHOICES: { id: Choice; label: string }[] = [
    { id: 'merge', label: 'Merge' },
    { id: 'replace', label: 'Replace' },
    { id: 'rename', label: 'New name' },
  ]
  const CHOICE_HINT: Record<Choice, string> = {
    merge: 'Its songs are added to your album; ones already there are skipped.',
    replace: 'Its songs replace the ones in your album.',
    rename: 'It is saved as a separate album.',
  }

  let el: HTMLElement | undefined = $state()
  onMount(() => el?.scrollIntoView({ block: 'nearest', behavior: motionMs(1) ? 'smooth' : 'auto' }))
</script>

<section class="import" aria-label="Import backup" bind:this={el}>
  <h3>Import backup</h3>
  <p class="hint">
    It holds {plural(albums.length, 'album')} and {plural(songCount, 'song')}. Pick what to add to your
    library; your settings stay as they are.
  </p>

  <div class="groups">
    {#if loose.length > 0}
      <div class="group">
        <div class="ghead">
          <button type="button" class="switch" role="checkbox" aria-checked={looseOn} onclick={toggleLoose}>
            <span class="gname">Loose songs <small>{pickedIn(loose)} of {loose.length}</small></span><span class="mark"></span>
          </button>
          <button type="button" class="fold" aria-expanded={open.includes('loose')} aria-label={open.includes('loose') ? 'Hide the loose songs' : 'Pick loose songs'} onclick={() => fold('loose')}>{open.includes('loose') ? '−' : '+'}</button>
        </div>
        {#if open.includes('loose')}
          <div class="songs" transition:slide={{ duration: motionMs(150) }}>
            {#each loose as s (s.id)}
              <button type="button" class="switch song" role="checkbox" aria-checked={isOn(s.id)} onclick={() => toggleSong(null, s)}>
                <span class="sname">{s.title} <small>{s.bpm}</small></span><span class="mark"></span>
              </button>
            {/each}
          </div>
        {/if}
      </div>
    {/if}

    {#each albums as a (a.id)}
      {@const on = albumOn(a)}
      {@const problem = nameProblem(a)}
      <div class="group">
        <div class="ghead">
          <button type="button" class="switch" role="checkbox" aria-checked={on} onclick={() => toggleAlbum(a)}>
            <span class="gname">{a.name} <small>{a.songs.length === 0 ? 'empty' : `${pickedIn(a.songs)} of ${a.songs.length}`}</small></span><span class="mark"></span>
          </button>
          {#if a.songs.length > 0}
            <button type="button" class="fold" aria-expanded={open.includes(a.id)} aria-label={open.includes(a.id) ? `Hide the songs of ${a.name}` : `Pick songs from ${a.name}`} onclick={() => fold(a.id)}>{open.includes(a.id) ? '−' : '+'}</button>
          {:else}
            <span></span>
          {/if}
        </div>
        {#if on && clashes(a)}
          <div class="clash">
            <p class="note">An album called “{a.name}” already exists.</p>
            <div class="seg" role="group" aria-label="What to do with {a.name}">
              {#each CHOICES as c (c.id)}
                <button type="button" class:on={choiceOf(a) === c.id} aria-pressed={choiceOf(a) === c.id} onclick={() => (choice[a.id] = c.id)}>{c.label}</button>
              {/each}
            </div>
            {#if choiceOf(a) === 'rename'}
              <input class="text-input" type="text" maxlength="60" aria-label="New name for {a.name}" value={nameOf(a)} oninput={(e) => (names[a.id] = e.currentTarget.value)} />
            {/if}
            <p class="hint" class:warn={problem}>{problem ?? CHOICE_HINT[choiceOf(a)]}</p>
          </div>
        {/if}
        {#if open.includes(a.id)}
          <div class="songs" transition:slide={{ duration: motionMs(150) }}>
            {#each a.songs as s (s.id)}
              <button type="button" class="switch song" role="checkbox" aria-checked={isOn(s.id)} onclick={() => toggleSong(a, s)}>
                <span class="sname">{s.title} <small>{s.bpm}</small></span><span class="mark"></span>
              </button>
            {/each}
          </div>
        {/if}
      </div>
    {:else}
      {#if loose.length === 0}<p class="hint">This backup has no songs or albums.</p>{/if}
    {/each}
  </div>

  <button type="button" class="btn primary wide" disabled={empty || blocked} onclick={() => ctrl.act.mergeImport(plan)}>Add to my library</button>
  <div class="two">
    <button type="button" class="btn danger" onclick={ctrl.act.replaceWithImport}>Replace everything</button>
    <button type="button" class="btn" onclick={ctrl.act.cancelImport}>Cancel</button>
  </div>
</section>

<style>
  .import { display: flex; flex-direction: column; gap: 10px; padding: 10px; border: 1px dashed var(--line-hi); }
  h3 { font-size: .8rem; font-weight: 900; letter-spacing: .08em; text-transform: uppercase; }
  .groups { display: flex; flex-direction: column; gap: 6px; }
  .group { display: flex; flex-direction: column; gap: 4px; }
  .ghead { display: grid; grid-template-columns: minmax(0, 1fr) var(--hit); gap: 4px; }
  .gname, .sname { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; text-align: left; }
  small { font-size: .7rem; color: var(--dim); letter-spacing: .02em; margin-left: 6px; }
  .fold { min-height: var(--hit); border: 1px solid var(--line-hi); background: var(--surface); font-size: 1.2rem; font-weight: 900; }
  .songs { display: flex; flex-direction: column; gap: 2px; padding-left: 14px; }
  .switch.song { min-height: calc(var(--hit) * 0.85); font-size: .75rem; }
  .clash { display: flex; flex-direction: column; gap: 6px; padding-left: 14px; }
  .note { font-size: .75rem; font-weight: 800; color: var(--text); line-height: 1.4; }
  .two { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
</style>
