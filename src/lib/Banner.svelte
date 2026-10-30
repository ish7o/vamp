<script lang="ts">
  import { useCtrl } from './ctrl.ts'
  const ctrl = useCtrl()
</script>

<div class="banner" role="alert">
  <span>{ctrl.ui.banner}</span>
  <button type="button" class="x" aria-label="Dismiss" onclick={ctrl.act.dismissBanner}>×</button>
</div>

<style>
  .banner {
    display: flex; align-items: center; justify-content: space-between; gap: 8px;
    background: var(--warn); color: #fff;
    padding: 0 4px 0 12px; min-height: var(--hit);
    font-weight: 800; font-size: 0.8rem;
  }
  .x { min-width: var(--hit); min-height: var(--hit); font-size: 1.4rem; color: #fff; }
</style>
