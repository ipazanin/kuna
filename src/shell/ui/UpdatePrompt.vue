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

<style scoped>
.update-prompt {
  position: fixed;
  z-index: 40;
  inset-inline-end: calc(var(--chat-width, 0px) + max(1rem, env(safe-area-inset-right)));
  bottom: calc(1rem + max(env(safe-area-inset-bottom), var(--toast-room)));
  display: flex;
  align-items: center;
  gap: 0.75rem;
  max-width: min(26rem, calc(100vw - 2rem - var(--chat-width, 0px)));
  padding: 0.625rem 0.625rem 0.625rem 0.875rem;
  border: 1px solid var(--border-strong);
  border-radius: var(--radius-card);
  background: var(--surface-elevated);
  box-shadow: var(--elevation-overlay);
}

/* The chat in the page's place has its prompt at the bottom, where the notice would sit. The notice comes back when the chat closes. */
:root:has([data-chat-place='pane']) .update-prompt {
  display: none;
}
</style>
