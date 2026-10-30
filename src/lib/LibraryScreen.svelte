<script lang="ts">
  import { fade } from 'svelte/transition'
  import AlbumList from './AlbumList.svelte'
  import AlbumView from './AlbumView.svelte'
  import SharedInbox from './SharedInbox.svelte'
  import { motionMs } from './motion.ts'
  import { useCtrl } from './ctrl.ts'
  const ctrl = useCtrl()
</script>

<div class="screen">
  <SharedInbox />
  {#key ctrl.ui.libraryAlbum}
    <div class="pane" in:fade={{ duration: motionMs(120) }}>
      {#if ctrl.ui.libraryAlbum}
        <AlbumView />
      {:else}
        <AlbumList />
      {/if}
    </div>
  {/key}
</div>

<style>
  .pane { display: flex; flex-direction: column; gap: 10px; }
</style>
