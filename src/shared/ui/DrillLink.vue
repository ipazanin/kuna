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
    /** A faint underline at rest, for a link among values that do not open, such as a record a page's facts name. */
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

<style scoped>
.drill-link {
  border-radius: 3px;
  text-decoration-line: underline;
  text-decoration-color: transparent;
  text-decoration-thickness: 1px;
  text-underline-offset: 3px;
  transition: text-decoration-color 120ms ease;
}

/* A link in running text or among plain values reads as text, so a faint underline shows it opens. */
.drill-link.in-prose,
.drill-link.marked {
  text-decoration-color: var(--border-strong);
}

.drill-link:hover {
  text-decoration-color: var(--accent);
}

.drill-link:focus-visible {
  text-decoration-color: var(--accent);
}

/* On a phone the figure is a tap target, so the link takes the 44 px height app.css sets. */
@media (max-width: 639px) {
  .drill-link:not(.in-prose, .inline-target) {
    display: inline-flex;
    max-width: 100%;
    align-items: center;
  }

  /* In a sentence the link stays on the text's baseline and is 44 px tall, which only the lines holding a link grow to. A name longer than the line, such as a bank's payee string, breaks inside the link. */
  .drill-link.in-prose {
    display: inline-block;
    max-width: 100%;
    line-height: 44px;
    overflow-wrap: anywhere;
    text-decoration-color: currentcolor;
  }

  /* Padding up to 44 px makes the tap area, and the same margin taken back keeps the line its text's height, so a name that wraps grows the link instead of running into the next line. */
  .drill-link.in-cell {
    min-height: 0;
    padding-block: max(0px, (44px - 1lh) / 2);
    margin-block: min(0px, (1lh - 44px) / 2);
  }
}
</style>
