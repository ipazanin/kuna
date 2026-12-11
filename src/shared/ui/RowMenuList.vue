<script setup lang="ts">
import UButton from '@nuxt/ui/components/Button.vue'

import type { RowAction } from './rowMenu'

/** A row's actions as one full-width button each, the body of `RowMenu`'s sheet. An action with `to` is a link, and every action emits `choose`. */
defineProps<{
  actions: readonly RowAction[]
}>()

const emit = defineEmits<{ choose: [action: RowAction] }>()
</script>

<template>
  <ul class="flex flex-col">
    <li v-for="action in actions" :key="action.testid">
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
        @click="emit('choose', action)"
      />
    </li>
  </ul>
</template>
