<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router'
import UFormField from '@nuxt/ui/components/FormField.vue'
import USelect from '@nuxt/ui/components/Select.vue'

import NewRecordButton from '../../../../shared/ui/NewRecordButton.vue'
import { words } from './words'

/** One of the books' clients by its short name, or a new one added on its own page and picked on the way back. */
const client = defineModel<string>({ required: true })

defineProps<{
  label: string
  error: string | false
  help?: string
  items: { label: string; value: string }[]
  placeholder: string
  /** The page that adds a client for this field. */
  newClient: RouteLocationRaw
  testId: string
}>()
</script>

<template>
  <UFormField :label="label" :error="error" v-bind="help === undefined ? {} : { help }">
    <div class="flex items-center gap-2">
      <USelect v-model="client" :items="items" :placeholder="placeholder" class="min-w-0 flex-1" :data-testid="testId" />
      <NewRecordButton :to="newClient" :label="words.clientPage.newClient" :data-testid="`${testId}-new`" />
    </div>
  </UFormField>
</template>
