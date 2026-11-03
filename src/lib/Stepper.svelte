<script lang="ts">
  import { holdRepeat } from './holdRepeat.ts'

  let {
    value,
    min,
    max,
    step = 1,
    label,
    unit = '',
    onChange,
  }: {
    value: number
    min: number
    max: number
    step?: number
    label: string
    unit?: string
    onChange: (v: number) => void
  } = $props()

  const clamp = (v: number) => Math.round(Math.max(min, Math.min(max, v)) * 100) / 100

  /** Typed text: comma decimals are fine, the value snaps to `step`; anything unreadable is dropped. */
  function commit(input: HTMLInputElement) {
    const typed = Number(input.value.trim().replace(',', '.'))
    const next = input.value.trim() !== '' && Number.isFinite(typed) ? clamp(Math.round(typed / step) * step) : value
    if (next !== value) onChange(next)
    input.value = String(next)
  }

  function onKeydown(e: KeyboardEvent) {
    const input = e.currentTarget as HTMLInputElement
    if (e.key === 'Enter') input.blur()
    else if (e.key === 'Escape') {
      input.value = String(value)
      input.blur()
    }
  }
</script>

<div class="stepper" role="group" aria-label={label}>
  <button type="button" aria-label="{label}: less" disabled={value <= min} use:holdRepeat={() => onChange(clamp(value - step))}>−</button>
  <label class="num">
    <input
      type="text"
      inputmode="decimal"
      enterkeyhint="done"
      autocomplete="off"
      aria-label={label}
      value={String(value)}
      onfocus={(e) => e.currentTarget.select()}
      onblur={(e) => commit(e.currentTarget)}
      onkeydown={onKeydown}
    />
    {#if unit}<span class="unit">{unit}</span>{/if}
  </label>
  <button type="button" aria-label="{label}: more" disabled={value >= max} use:holdRepeat={() => onChange(clamp(value + step))}>+</button>
</div>
