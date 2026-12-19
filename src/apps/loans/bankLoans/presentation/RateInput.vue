<script setup lang="ts">
import { ref, watch } from 'vue'
import UInput from '@nuxt/ui/components/Input.vue'

import { withLanguageDecimalMark } from '../../../../shared/money/typedAmount'

/**
 * A yearly rate typed into a field. A rate filled in from the books, such as `2.95`, shows the decimal mark of the language on
 * screen, and `typedRate` reads either mark.
 */
const rate = defineModel<string>({ required: true })

withDefaults(defineProps<{ placeholder?: string }>(), { placeholder: '' })

const shown = ref(withLanguageDecimalMark(rate.value))

watch(rate, (text) => {
  if (text !== shown.value) shown.value = withLanguageDecimalMark(text)
})

function typed(text: string | number): void {
  shown.value = String(text)
  rate.value = shown.value
}
</script>

<template>
  <UInput :model-value="shown" :placeholder="placeholder" inputmode="decimal" @update:model-value="typed" />
</template>
