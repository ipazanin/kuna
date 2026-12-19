<script setup lang="ts">
/**
 * A table of figures in a card, styled by `.data-table`: hairline rows, muted headings, cells on one
 * line unless marked `cell-wraps`. Its frame is the container that `@md:table-cell` and the like
 * answer to, and it scrolls sideways only when the table cannot fit.
 */
defineProps<{
  /** What a screen reader calls the table, when no heading or caption names it. */
  label?: string
  /** Every row of a table that renders only the rows near the window, its head included, so a screen reader says how long it is. */
  rowCount?: number
  /** Lays the columns out from the header's widths alone, so they keep their widths whichever rows a table that renders only the rows near the window shows. */
  fixed?: boolean
}>()
</script>

<template>
  <div class="@container relative overflow-x-auto">
    <table class="data-table w-full" :class="{ 'table-fixed': fixed }" :aria-label="label" :aria-rowcount="rowCount">
      <slot />
    </table>
  </div>
</template>
