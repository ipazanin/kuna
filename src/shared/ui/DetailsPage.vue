<script lang="ts">
/** What a details page shows: a skeleton while the books open, the record, the line that the address names no record, or only its link back while the books could not be read. */
export type DetailsState = 'opening' | 'found' | 'missing' | 'failed'
</script>

<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router'
import UButton from '@nuxt/ui/components/Button.vue'

import EmptyState from './EmptyState.vue'
import PageHeader from './PageHeader.vue'
import ScreenSkeleton from './ScreenSkeleton.vue'

/**
 * The page of one record: a link back to its list, then the record's name with what it is and its actions over what the page
 * shows of it. While the books open it shows a skeleton, and when the address names no record of the books it says so under the
 * page's own title. The `dialogs` slot stays whatever the page shows, so a dialog that deletes the record can close and leave.
 */
withDefaults(
  defineProps<{
    /** The list the record opens from, which the link at the top leads back to. */
    back: { readonly to: RouteLocationRaw; readonly label: string }
    state: DetailsState
    /** The record's name, while the page shows it. */
    title?: string
    description?: string
    /** What the page shows when the address names no record: the page's title, such as Entry, and the line under it. */
    missing: { readonly title: string; readonly line: string; readonly description?: string; readonly icon: string }
  }>(),
  { title: '', description: '' },
)
</script>

<template>
  <section class="flex flex-col gap-6">
    <UButton
      :to="back.to"
      :label="back.label"
      icon="i-lucide-arrow-left"
      color="neutral"
      variant="link"
      :ui="{ label: 'whitespace-normal text-start' }"
      class="-mb-4 max-w-full self-start px-0"
      data-testid="details-back"
    />
    <ScreenSkeleton v-if="state === 'opening'" />
    <template v-else-if="state === 'found'">
      <PageHeader :title="title" :description="description">
        <template v-if="$slots.actions" #actions>
          <slot name="actions" />
        </template>
      </PageHeader>
      <slot />
    </template>
    <template v-else-if="state === 'missing'">
      <PageHeader :title="missing.title" />
      <EmptyState :icon="missing.icon" :title="missing.line" :description="missing.description" data-testid="details-missing" />
    </template>
    <slot name="dialogs" />
  </section>
</template>
