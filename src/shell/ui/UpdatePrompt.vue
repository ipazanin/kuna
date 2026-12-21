<script setup lang="ts">
import { ref } from 'vue'
import UButton from '@nuxt/ui/components/Button.vue'
import UIcon from '@nuxt/ui/components/Icon.vue'

import { useAppUpdate } from '../pwa/appUpdate'
import { words } from './words'

const { updateReady, applyUpdate } = useAppUpdate()
/** Held in memory only, so the next page load shows the notice again while the new version still waits. */
const putAway = ref(false)
</script>

<template>
  <div v-if="updateReady && !putAway" class="update-prompt" role="status" data-testid="update-prompt">
    <UIcon name="i-lucide-sparkles" class="size-4 shrink-0 text-primary" aria-hidden="true" />
    <p class="min-w-0 flex-1 type-body">{{ words.update.ready }}</p>
    <div class="flex shrink-0 items-center gap-1">
      <UButton :label="words.update.reload" icon="i-lucide-refresh-cw" size="sm" @click="applyUpdate" />
      <UButton icon="i-lucide-x" color="neutral" variant="ghost" size="sm" :aria-label="words.update.later" :title="words.update.later" data-testid="update-later" @click="putAway = true" />
    </div>
  </div>
</template>
