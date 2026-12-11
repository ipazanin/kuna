<script setup lang="ts">
import UButton from '@nuxt/ui/components/Button.vue'
import UInput from '@nuxt/ui/components/Input.vue'

import { usePhoneLayout } from '../layout/viewport'
import { words } from './words'

/**
 * The search over a list, in one look everywhere: a magnifier, a placeholder that says what it reads, a shorter one on a phone,
 * and a cross that clears it once it holds text, which the text stops short of, also where a phone makes the cross 44 px. From 640 px it is never under 20rem, and it fills its row until its container
 * reaches 42rem, since Nuxt UI's text is a step larger below 768 px and a long placeholder needs more than 20rem there. Attributes such as a test id reach the input.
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
    class="w-full min-w-0 sm:min-w-80 @2xl:w-80 @2xl:flex-none"
    :ui="text === '' ? {} : { base: 'max-sm:pe-14' }"
  >
    <template v-if="text !== ''" #trailing>
      <UButton icon="i-lucide-x" color="neutral" variant="ghost" size="xs" :aria-label="words.search.clear" data-testid="search-clear" @click="text = ''" />
    </template>
  </UInput>
</template>
