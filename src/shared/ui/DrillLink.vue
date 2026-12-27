<script setup lang="ts">
import { RouterLink } from 'vue-router'
import type { RouteLocationRaw } from 'vue-router'

withDefaults(
  defineProps<{
    /** Null when no row is behind the figure, which then shows as plain text. */
    to: RouteLocationRaw | null
    /** What the link opens: `record` is one record, rule, page or settings section, `rows` is the list of rows behind a figure, such as a step of a build-up or a total. */
    kind: 'record' | 'rows'
    /** Accessible name when the visible text alone does not say what opens, such as a bare amount. */
    label?: string
    /**
     * A link in the middle of a sentence or a running label, such as a payee's name in a totals line. It carries a faint underline
     * at rest, and on a phone it makes its own line 44 px tall and is underlined in full. A link that ends a sentence goes on its own
     * line with `inline-target` instead.
     */
    inProse?: boolean
    /** A faint underline at rest, for a link among values that do not open, such as a record a page's facts name, or one of a list of links under a card, such as the rules behind a figure. */
    marked?: boolean
    /** A link on a line among others, such as a name in a table cell, a list row or a caption. On a phone its tap area is 44 px tall while its line keeps the text's height. */
    inCell?: boolean
  }>(),
  { inProse: false, marked: false, inCell: false },
)
</script>

<template>
  <RouterLink v-if="to !== null" :to="to" :aria-label="label" class="drill-link" :class="{ 'in-prose': inProse, marked, 'in-cell': inCell }">
    <slot />
  </RouterLink>
  <span v-else><slot /></span>
</template>
