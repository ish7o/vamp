<script lang="ts">
  import { useCtrl } from './ctrl.ts'
  let { key }: { key: string } = $props()
  const ctrl = useCtrl()
</script>

{#if ctrl.ui.notice?.key === key}<p class="notice" role="status">{ctrl.ui.notice.text}</p>{/if}
