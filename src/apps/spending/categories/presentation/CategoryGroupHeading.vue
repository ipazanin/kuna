<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router'
import UIcon from '@nuxt/ui/components/Icon.vue'

import { plural } from '../../../../shared/text/translation'
import DrillLink from '../../../../shared/ui/DrillLink.vue'
import { words } from './words'

/**
 * The heading of a group of categories with its count of categories while folded. A group with a page of its own folds on its
 * arrow and opens its page from its name. Any other heading is one button that folds.
 */
defineProps<{
  name: string
  /** The group's page, or none for a heading of no record, such as the fixed categories'. */
  to?: RouteLocationRaw | null
  folded: boolean
  /** The id of the list the heading folds. */
  controls: string
  /** How many categories the group holds. */
  count: number
  /** The colour token of the group's swatch, or none for a group without a colour. */
  colour?: string | undefined
  /** A hidden group's name reads quieter. */
  muted?: boolean
}>()

const emit = defineEmits<{
  toggle: []
}>()

defineSlots<{
  /** A link under the heading and outside it, such as a count of the rules behind the group, starting under its name past the arrow and the swatch. */
  under?: () => unknown
}>()
</script>

<template>
  <div>
    <h3 v-if="to" class="flex items-center gap-2">
      <button
        type="button"
        class="flex shrink-0 items-center self-stretch focus-inset max-sm:-me-7"
        :aria-label="words.foldOf(name)"
        :aria-expanded="!folded"
        :aria-controls="controls"
        data-testid="spending-category-fold"
        @click="emit('toggle')"
      >
        <UIcon name="i-lucide-chevron-down" class="size-4 shrink-0 text-muted transition-transform motion-reduce:transition-none" :class="{ '-rotate-90': folded }" aria-hidden="true" />
      </button>
      <span v-if="colour !== undefined" class="size-2 shrink-0 rounded-[2px]" :style="{ background: `var(${colour})` }" aria-hidden="true" />
      <span class="flex min-w-0 flex-col items-start py-2">
        <DrillLink kind="record" :to="to" in-cell class="break-words" :class="{ 'text-muted': muted }" data-testid="spending-category-open">{{ name }}</DrillLink>
        <span v-if="folded" class="type-caption" data-testid="spending-category-fold-summary">{{ plural(words.count(count), count) }}</span>
      </span>
    </h3>
    <h3 v-else>
      <button
        type="button"
        class="flex w-full items-center gap-2 py-2 text-start focus-inset"
        :aria-expanded="!folded"
        :aria-controls="controls"
        data-testid="spending-category-fold"
        @click="emit('toggle')"
      >
        <UIcon name="i-lucide-chevron-down" class="size-4 shrink-0 text-muted transition-transform motion-reduce:transition-none" :class="{ '-rotate-90': folded }" aria-hidden="true" />
        <span v-if="colour !== undefined" class="size-2 shrink-0 rounded-[2px]" :style="{ background: `var(${colour})` }" aria-hidden="true" />
        <span class="flex min-w-0 flex-col items-start">
          <span class="break-words" :class="{ 'text-muted': muted }">{{ name }}</span>
          <span v-if="folded" class="type-caption" data-testid="spending-category-fold-summary">{{ plural(words.count(count), count) }}</span>
        </span>
      </button>
    </h3>
    <div v-if="$slots.under" class="flex empty:hidden sm:pb-2" :class="colour !== undefined ? 'ms-10' : 'ms-6'">
      <slot name="under" />
    </div>
  </div>
</template>
