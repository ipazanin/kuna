<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import USlideover from '@nuxt/ui/components/Slideover.vue'

import type { RowAction, RowActions } from './rowMenu'
import RowMenuList from './RowMenuList.vue'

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
      <RowMenuList :actions="shown?.actions ?? []" data-testid="row-menu" @choose="choose" />
    </template>
  </USlideover>
</template>
