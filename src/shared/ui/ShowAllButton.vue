<script lang="ts">
/** How many entries a long list shows before "Show all". */
export const FIRST_SHOWN = 10
</script>

<script setup lang="ts">
import UButton from '@nuxt/ui/components/Button.vue'
import { nextTick, useTemplateRef } from 'vue'

import { words } from './words'

/**
 * The foot of a long list that shows its first ten entries, or of a cut text, with the button that shows the rest.
 * Show fewer keeps the button where it was on screen.
 */
defineProps<{
  /** Every entry of the list. A cut text has no count. */
  total?: number
  /** The id of what the button shows in full, for a screen reader to tell two such buttons apart. */
  controls?: string
}>()

const expanded = defineModel<boolean>('expanded', { required: true })
const root = useTemplateRef<HTMLElement>('root')

async function toggle(): Promise<void> {
  if (!expanded.value || root.value === null) {
    expanded.value = !expanded.value
    return
  }
  const before = root.value.getBoundingClientRect().top
  expanded.value = false
  await nextTick()
  // Read after the update, so any scroll anchoring the browser applied is already in the second top.
  window.scrollBy({ top: root.value.getBoundingClientRect().top - before })
}
</script>

<template>
  <div ref="root" class="flex flex-wrap items-center gap-x-3 gap-y-1">
    <UButton
      :label="expanded ? words.showFewer : words.showAll(total)"
      :trailing-icon="expanded ? 'i-lucide-chevron-up' : 'i-lucide-chevron-down'"
      color="neutral"
      variant="outline"
      size="sm"
      :aria-expanded="expanded"
      :aria-controls="controls"
      data-testid="show-all"
      @click="toggle"
    />
    <span v-if="!expanded && total !== undefined" class="figure type-caption">{{ words.shownOf(FIRST_SHOWN, total) }}</span>
  </div>
</template>
