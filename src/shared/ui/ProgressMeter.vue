<script lang="ts">
export interface MeterPart {
  readonly value: number
  /** Any CSS colour, usually a token such as `var(--loan-principal)`. */
  readonly colour: string
  /** Stripes over the colour, for a part someone else pays or a debt carried in from before. The bar's label names which. */
  readonly striped?: boolean
}
</script>

<script setup lang="ts">
import { computed } from 'vue'

/** A bar split into parts in proportion to their values, read out as its label since a meter element cannot draw parts. */
const props = withDefaults(
  defineProps<{
    parts: readonly MeterPart[]
    /** What the bar shows in words, such as "14% of €180,000.00 paid back". */
    label: string
    height?: number
    /** Where an upright tick marks a threshold such as a limit, in the parts' own units from the bar's start. Null draws none. */
    marker?: number | null
  }>(),
  { height: 6, marker: null },
)

const shown = computed(() => props.parts.filter((part) => part.value > 0))
const markerAt = computed(() => {
  if (props.marker === null) return null
  const whole = shown.value.reduce((sum, part) => sum + part.value, 0)
  return whole <= 0 ? 0 : Math.min(Math.max(props.marker / whole, 0), 1)
})
</script>

<template>
  <div role="img" :aria-label="label" class="relative">
    <div class="flex gap-0.5 overflow-hidden rounded-full" :style="{ height: `${height}px` }">
      <span v-for="(part, index) in shown" :key="index" class="meter-part" :class="{ striped: part.striped }" :style="{ flexGrow: part.value, '--part': part.colour }" />
    </div>
    <span v-if="markerAt !== null" class="meter-marker" :style="{ '--at': markerAt }" data-meter-marker />
  </div>
</template>

<style scoped>
.meter-part {
  flex-basis: 0;
  min-width: 3px;
  background: var(--part);
}

.meter-part.striped {
  background: repeating-linear-gradient(45deg, var(--chart-hatch) 0 2px, transparent 2px 5px), var(--part);
}

/* Reaches past the bar's edges so it shows against the card as well as against any part, and stays inside the bar at either end. */
.meter-marker {
  position: absolute;
  top: -3px;
  bottom: -3px;
  left: clamp(0px, calc(var(--at) * 100% - 1px), calc(100% - 2px));
  width: 2px;
  border-radius: 1px;
  background: var(--chart-ink);
}
</style>
