<script lang="ts">
/** How many entries a long list shows before "Show all". */
export const FIRST_SHOWN = 10
</script>

<script setup lang="ts">
import UButton from '@nuxt/ui/components/Button.vue'

import { words } from './words'

/** The foot of a long list that shows its first ten entries, or of a cut text, with the button that shows the rest. */
defineProps<{
  /** Every entry of the list. A cut text has no count. */
  total?: number
  /** The id of what the button shows in full, for a screen reader to tell two such buttons apart. */
  controls?: string
}>()

const expanded = defineModel<boolean>('expanded', { required: true })
</script>

<template>
  <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
    <UButton
      :label="expanded ? words.showFewer : words.showAll(total)"
      :trailing-icon="expanded ? 'i-lucide-chevron-up' : 'i-lucide-chevron-down'"
      color="neutral"
      variant="outline"
      size="sm"
      :aria-expanded="expanded"
      :aria-controls="controls"
      data-testid="show-all"
      @click="expanded = !expanded"
    />
    <span v-if="!expanded && total !== undefined" class="figure type-caption">{{ words.shownOf(FIRST_SHOWN, total) }}</span>
  </div>
</template>
