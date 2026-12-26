<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router'
import UButton from '@nuxt/ui/components/Button.vue'
import UFormField from '@nuxt/ui/components/FormField.vue'
import USelect from '@nuxt/ui/components/Select.vue'

import { roomAtLeast } from '../../../../shared/layout/pageRoom'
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

/** Below 42rem of page New client shows its icon alone, whatever the field's width, so a field on half the form's row keeps room for its placeholder. */
const labelled = roomAtLeast(42)
</script>

<template>
  <UFormField :label="label" :error="error" v-bind="help === undefined ? {} : { help }">
    <div class="flex items-center gap-2">
      <USelect v-model="client" :items="items" :placeholder="placeholder" class="min-w-0 flex-1" :data-testid="testId" />
      <UButton
        :to="newClient"
        v-bind="labelled ? { label: words.clientPage.newClient } : {}"
        :aria-label="words.clientPage.newClient"
        icon="i-lucide-plus"
        color="neutral"
        variant="outline"
        class="shrink-0"
        :data-testid="`${testId}-new`"
      />
    </div>
  </UFormField>
</template>
