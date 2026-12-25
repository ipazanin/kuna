<script setup lang="ts">
defineProps<{
  title: string
  description?: string
}>()
</script>

<template>
  <header class="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
    <div class="min-w-0">
      <h1 data-testid="screen-title" tabindex="-1" class="screen-title break-words type-page-title">{{ title }}</h1>
      <p v-if="description" class="mt-1 max-w-prose type-aside">{{ description }}</p>
    </div>
    <div v-if="$slots.actions" data-testid="page-header-actions" class="flex min-h-(--text-title--line-height) flex-wrap items-center gap-2">
      <slot name="actions" />
    </div>
  </header>
</template>
