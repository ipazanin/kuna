<script setup lang="ts">
/**
 * A table row that stands for a record and opens its page on a tap anywhere on the row, or a card in a list that stands in for
 * such a row on a phone. The link in its heading cell or its title stays the row's one link, so the keyboard, a screen
 * reader and Open in new tab use it. A control or a cell's own link inside the row works only itself, and a modified
 * click or a click that ends a text selection opens nothing.
 */
import { useRouter, type RouteLocationRaw } from 'vue-router'

import { clickOpensRecord } from './recordRow'

const props = withDefaults(
  defineProps<{
    /** The record the row opens, or null for a row that opens nothing, such as a total or a cash line. */
    to?: RouteLocationRaw | null
    /** `li` for a card in a list that stands in for the table's row where the table does not fit. */
    as?: 'tr' | 'li'
  }>(),
  { to: null, as: 'tr' },
)

const router = useRouter()

function openRecord(event: MouseEvent): void {
  const row = event.currentTarget
  if (props.to === null || row === null || !clickOpensRecord(event, row)) return
  void router.push(props.to)
}
</script>

<template>
  <component
    :is="as"
    :data-record-row="to !== null ? '' : undefined"
    :data-opens-nothing="to !== null ? undefined : ''"
    :class="{ 'cursor-pointer transition-colors hover:bg-elevated': to !== null }"
    @click="openRecord"
  >
    <slot />
  </component>
</template>
