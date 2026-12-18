<script setup lang="ts">
import ProgressMeter from '../../shared/ui/ProgressMeter.vue'

/** ProgressMeter's states: parts, a striped part someone else pays, and a tick where a limit ran out, partway along or before the bar starts behind a striped debt carried in. */
</script>

<template>
  <div class="flex flex-col gap-4">
    <ProgressMeter
      :parts="[
        { value: 25_725, colour: 'var(--loan-principal)' },
        { value: 154_274, colour: 'var(--loan-ahead)' },
      ]"
      label="14% of €180,000.00 paid back"
    />
    <ProgressMeter
      :parts="[
        { value: 154_274, colour: 'var(--loan-principal)' },
        { value: 1_050, colour: 'var(--loan-interest)', striped: true },
        { value: 69_552, colour: 'var(--loan-interest)' },
      ]"
      label="€154,274.21 principal and €70,602.32 interest, of which the subsidy pays €1,050.00"
      :height="10"
    />
    <ProgressMeter
      :parts="[
        { value: 4_365, colour: 'var(--chart-ink-muted)' },
        { value: 4_375, colour: 'var(--tone-negative)' },
      ]"
      :marker="4_365"
      label="€87.40 spent of €43.65 available, over by €43.75"
      :height="8"
      data-testid="gallery-meter-marker"
    />
    <p class="-mt-2 type-caption">A tick where a limit runs out, with the overspend after it</p>
    <ProgressMeter
      :parts="[
        { value: 1_000, colour: 'var(--chart-deemphasis)', striped: true },
        { value: 5_500, colour: 'var(--tone-negative)' },
      ]"
      :marker="0"
      label="€55.00 spent, after €10.00 carried in over the limit"
      :height="8"
    />
    <p class="-mt-2 type-caption">The tick at the start when nothing was left before the month began, with the debt carried in striped grey</p>
    <ProgressMeter
      :parts="[{ value: 8_000, colour: 'var(--chart-deemphasis)', striped: true }]"
      :marker="0"
      label="€0.00 spent, after €80.00 carried in over the limit"
      :height="8"
      data-testid="gallery-meter-carried"
    />
    <p class="-mt-2 type-caption">Stripes on a part someone else pays, as above, or on a debt carried in, here with nothing spent yet</p>
  </div>
</template>
