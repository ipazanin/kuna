<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import UButton from '@nuxt/ui/components/Button.vue'
import USlideover from '@nuxt/ui/components/Slideover.vue'

import type { RowAction, RowActions } from './rowMenu'

/**
 * A row's actions in a sheet from the bottom, which a long press or a right click on the row opens: the row's name over one
 * full-width button per action. From 640 px the sheet keeps a narrow width in the middle. Every action is also on the row or
 * its page, since a long press cannot be found.
 */
const menu = defineModel<RowActions | null>({ required: true })

/** The menu last opened, kept while the sheet slides away so its words stay until it is gone. */
const shown = ref<RowActions | null>(null)
watch(menu, (opened) => {
  if (opened !== null) shown.value = opened
})

const open = computed({
  get: () => (menu.value?.actions.length ?? 0) > 0,
  set: (opened) => {
    if (!opened) menu.value = null
  },
})

function choose(action: RowAction): void {
  menu.value = null
  action.run?.()
}
</script>

<template>
  <USlideover v-model:open="open" side="bottom" :title="shown?.title ?? ''" :ui="{ content: 'phone-sheet sm:mx-auto sm:max-w-md', body: 'p-2 sm:p-2' }">
    <template #body>
      <ul class="flex flex-col" data-testid="row-menu">
        <li v-for="action in shown?.actions ?? []" :key="action.testid">
          <UButton
            :label="action.label"
            :icon="action.icon"
            v-bind="action.to === undefined ? {} : { to: action.to }"
            color="neutral"
            variant="ghost"
            size="lg"
            block
            class="justify-start"
            :data-testid="action.testid"
            @click="choose(action)"
          />
        </li>
      </ul>
    </template>
  </USlideover>
</template>
