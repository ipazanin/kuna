<script setup lang="ts">
import MoneyText from '../../../../../shared/ui/MoneyText.vue'
import { words } from './words'
import type { Money } from '../../../../../shared/money/money'

/** An amount that opens how it is worked out, set like a drill link but with a dotted underline, since it opens a dialog and not the rows. */
defineProps<{
  cents: Money
  /** What the amount is, for a screen reader, such as "Benefit in kind in 2026". */
  label: string
}>()

defineEmits<{
  open: []
}>()
</script>

<template>
  <button type="button" class="build-up-button" :aria-label="words.figure.howItIsWorkedOut(label)" data-testid="build-up-button" @click="$emit('open')">
    <MoneyText :cents="cents" />
  </button>
</template>

<style scoped>
.build-up-button {
  border-radius: 3px;
  color: inherit;
  text-decoration-line: underline;
  text-decoration-style: dotted;
  text-decoration-color: var(--border-strong);
  text-decoration-thickness: 1px;
  text-underline-offset: 3px;
  transition:
    text-decoration-color 120ms ease,
    color 120ms ease;
}

.build-up-button:hover {
  color: var(--ink-strong);
  text-decoration-color: var(--accent);
}

@media (max-width: 639px) {
  /* A figure in a table cell keeps the line's height, as a DrillLink in a cell does, while padding makes its 44 px tap area. */
  .build-up-button {
    display: inline-flex;
    align-items: center;
    justify-content: flex-end;
    min-height: 0;
    padding-block: max(0px, (44px - 1lh) / 2);
    margin-block: min(0px, (1lh - 44px) / 2);
  }
}
</style>
