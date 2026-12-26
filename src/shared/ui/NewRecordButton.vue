<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router'
import UButton from '@nuxt/ui/components/Button.vue'

import { roomAtLeast } from '../layout/pageRoom'

/** The New button beside a field that picks a record, which opens the page that adds one so it comes back picked. */
defineProps<{
  /** The page that adds the record. */
  to: RouteLocationRaw
  /** The button's words, such as New client, which a screen reader hears while it shows its icon alone. */
  label: string
}>()

/** Below 42rem of page the button shows its icon alone, so a field on half the form's row keeps room for its placeholder. */
const labelled = roomAtLeast(42)
</script>

<template>
  <UButton :to="to" v-bind="labelled ? { label } : {}" :aria-label="label" icon="i-lucide-plus" color="neutral" variant="outline" class="shrink-0" />
</template>
