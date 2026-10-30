<script lang="ts">
  import { holdRepeat } from './holdRepeat.ts'

  let {
    value,
    min,
    max,
    step = 1,
    label,
    format = (v: number) => String(v),
    onChange,
  }: {
    value: number
    min: number
    max: number
    step?: number
    label: string
    format?: (v: number) => string
    onChange: (v: number) => void
  } = $props()

  const clamp = (v: number) => Math.round(Math.max(min, Math.min(max, v)) * 100) / 100
</script>

<div class="stepper" role="group" aria-label={label}>
  <button type="button" aria-label="{label}: less" disabled={value <= min} use:holdRepeat={() => onChange(clamp(value - step))}>−</button>
  <output aria-live="polite">{format(value)}</output>
  <button type="button" aria-label="{label}: more" disabled={value >= max} use:holdRepeat={() => onChange(clamp(value + step))}>+</button>
</div>
