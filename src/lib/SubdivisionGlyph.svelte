<script lang="ts">
  import type { NoteDivision } from '../domain/constants.ts'

  let { division }: { division: NoteDivision } = $props()
</script>

<!--
  Complex subdivisions currently render as temporary placeholder chips
  (text abbreviation in a box). When real per-subdivision SVG icons arrive,
  replace this {#if}/{:else} with a lookup keyed on division.label that
  returns the matching icon component — a pure asset change, no logic change.
-->
{#if division.complex}
  <span class="ph">{division.glyph}</span>
{:else}
  {division.glyph}
{/if}

<style>
  .ph {
    display: inline-flex; align-items: center; justify-content: center;
    min-width: 1.6rem; height: 1.35rem; padding: 0 0.3rem;
    border: 1px solid var(--brass-dim); border-radius: 4px;
    background: var(--panel-2);
    font-size: 0.66rem; line-height: 1; letter-spacing: 0.03em;
    color: var(--brass); font-style: normal;
  }
</style>