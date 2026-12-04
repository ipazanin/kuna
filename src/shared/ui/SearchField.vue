<script setup lang="ts">
import UButton from '@nuxt/ui/components/Button.vue'
import UInput from '@nuxt/ui/components/Input.vue'

import { usePhoneLayout } from '../layout/viewport'
import { words } from './words'

/**
 * The search over a list, in one look everywhere: a magnifier, a placeholder that says what it reads, a shorter one on a phone,
 * and a cross that clears it once it holds text. It fills its row on a phone and takes 20rem from 640 px. Attributes such as a
 * test id reach the input.
 */
defineProps<{
  /** What a screen reader calls the field. */
  label: string
  placeholder: string
  /** The placeholder on a phone, where the long one would not fit. */
  short?: string
}>()

const text = defineModel<string>({ required: true })
const phone = usePhoneLayout()
</script>

<template>
  <UInput
    v-model="text"
    icon="i-lucide-search"
    enterkeyhint="search"
    :placeholder="phone && short !== undefined ? short : placeholder"
    :aria-label="label"
    size="sm"
    class="w-full min-w-0 flex-1 sm:w-80 sm:flex-none"
  >
    <template v-if="text !== ''" #trailing>
      <UButton icon="i-lucide-x" color="neutral" variant="ghost" size="xs" :aria-label="words.search.clear" data-testid="search-clear" @click="text = ''" />
    </template>
  </UInput>
</template>
