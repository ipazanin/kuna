<script setup lang="ts">
import UIcon from '@nuxt/ui/components/Icon.vue'

import { plural } from '../../../../shared/text/translation'
import { words } from './words'

/** The heading of a group of categories, a button that folds and opens the group, with its count of categories while folded. */
defineProps<{
  name: string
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
</script>

<template>
  <h3>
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
</template>
