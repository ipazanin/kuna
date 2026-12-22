<script setup lang="ts">
import { computed, ref } from 'vue'
import UButton from '@nuxt/ui/components/Button.vue'
import UPopover from '@nuxt/ui/components/Popover.vue'
import USlideover from '@nuxt/ui/components/Slideover.vue'

import { usePhoneLayout } from '../../shared/layout/viewport'
import { words as storageWords } from '../../shared/storage/presentation/words'
import { useBrowserExports } from './browserExports'
import BrowserExportsList from './BrowserExportsList.vue'

/**
 * One Export button for the files kept in this browser, with their reminder dot, that opens each file's export:
 * in a popover from 640 px and a bottom sheet on a phone, which scrolls when the files outgrow a short screen.
 */
const props = withDefaults(
  defineProps<{
    /** The icon alone, with Export for a screen reader. */
    iconOnly?: boolean
  }>(),
  { iconOnly: false },
)

const phone = usePhoneLayout()
const open = ref(false)
const { reminder } = useBrowserExports()

const button = computed(() => ({
  icon: 'i-lucide-download',
  label: props.iconOnly ? '' : storageWords.localFile.export,
  'aria-label': [storageWords.localFile.export, reminder.value].filter(Boolean).join('. '),
  color: 'neutral' as const,
  variant: 'outline' as const,
  size: 'sm' as const,
  class: ['top-bar-action', { 'has-reminder': reminder.value !== null }],
  'data-testid': 'exports-button',
}))
</script>

<template>
  <template v-if="phone">
    <UButton v-bind="button" @click="open = true" />
    <USlideover v-model:open="open" side="bottom" :title="storageWords.localFile.export" :ui="{ content: 'phone-sheet' }">
      <template #body>
        <BrowserExportsList data-testid="exports-list" />
      </template>
    </USlideover>
  </template>
  <UPopover v-else v-model:open="open" :content="{ align: 'end', collisionPadding: 12 }">
    <UButton v-bind="button" />
    <template #content>
      <BrowserExportsList class="w-72 p-3" data-testid="exports-list" />
    </template>
  </UPopover>
</template>
