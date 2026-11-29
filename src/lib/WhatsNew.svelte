<script lang="ts">
  import changelogText from '../../CHANGELOG.md?raw'
  import { UNRELEASED, parseChangelog, sortReleases, type Release } from '../domain/changelog.ts'
  import { APP_VERSION } from '../storage/format.ts'

  // A modal like Dialog: ✕, Escape or a tap outside the card closes it.
  let { onClose }: { onClose: () => void } = $props()

  let el: HTMLDialogElement | undefined = $state()
  $effect(() => {
    if (el && !el.open) el.showModal()
  })

  // Unreleased notes are for development builds only.
  const releases = sortReleases(parseChangelog(changelogText)).filter((r) => !import.meta.env.PROD || r.version !== UNRELEASED)
  const when = (r: Release) => (r.date ? `${r.version} · ${r.date}` : r.version)
  const title = (r: Release) => (r.version === APP_VERSION ? `Current (${when(r)})` : when(r))

  // The card fills the dialog, so a click whose target is the dialog itself landed on the backdrop.
  function backdrop(e: MouseEvent) {
    if (e.target === el) onClose()
  }
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
<dialog bind:this={el} class="news" aria-labelledby="news-title" oncancel={onClose} onclick={backdrop}>
  <div class="card">
    <div class="head">
      <h2 id="news-title">What's new</h2>
      <button type="button" class="x" aria-label="Close" onclick={onClose}>✕</button>
    </div>
    <!-- Focus starts on the notes (scrollable with the keyboard), not on ✕. -->
    <!-- svelte-ignore a11y_autofocus -->
    <div class="body" tabindex="-1" autofocus>
      {#each releases as r (r.version)}
        <section class="release" class:current={r.version === APP_VERSION}>
          <h3>{title(r)}</h3>
          <ul>
            {#each r.items as item, i (i)}<li>{item}</li>{/each}
          </ul>
        </section>
      {/each}
    </div>
  </div>
</dialog>

<style>
  .news {
    margin: auto; width: min(92vw, 460px); max-height: min(80vh, 640px); padding: 0; overflow: hidden;
    background: var(--surface); color: var(--text); border: 2px solid var(--text);
  }
  .news::backdrop { background: rgb(0 0 0 / 0.75); }
  /* only the notes scroll; the heading and ✕ stay put (4px: the dialog's border) */
  .card { display: flex; flex-direction: column; max-height: calc(min(80vh, 640px) - 4px); }
  .head { display: grid; grid-template-columns: minmax(0, 1fr) var(--hit); align-items: center; border-bottom: 1px solid var(--line); }
  h2 { padding: 0 16px; font-size: 0.8rem; font-weight: 900; letter-spacing: 0.1em; text-transform: uppercase; color: var(--text); }
  .x { min-height: var(--hit); border-left: 1px solid var(--line); font-size: 1rem; font-weight: 900; color: var(--dim); }
  .body { overflow-y: auto; padding: 14px 16px 16px; display: flex; flex-direction: column; gap: 16px; outline: none; }
  .release h3 { font-size: 0.75rem; font-weight: 800; letter-spacing: 0.06em; color: var(--dim); margin-bottom: 6px; }
  .release.current h3 { color: var(--signal); }
  .release ul { padding-left: 18px; display: flex; flex-direction: column; gap: 4px; }
  .release li { font-size: 0.85rem; line-height: 1.4; color: var(--text-2); }
</style>
