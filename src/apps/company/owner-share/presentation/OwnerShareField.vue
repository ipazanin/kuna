<script setup lang="ts">
import { computed } from 'vue'
import UButton from '@nuxt/ui/components/Button.vue'
import UFormField from '@nuxt/ui/components/FormField.vue'
import UInput from '@nuxt/ui/components/Input.vue'

import type { Money } from '../../../../shared/money/money'
import { subtractMoney, ZERO } from '../../../../shared/money/money'
import MoneyText from '../../../../shared/ui/MoneyText.vue'
import { useDisplayNames } from '../../workbook/application/useDisplayNames'
import { useWorkbook } from '../../workbook/application/workbookStore'
import { defaultShareOf, ownerPartOf, ownerShareText, typedOwnerShare } from '../domain/ownerShare'
import { words } from './words'

/**
 * The owner share of one cost as typed, with its category's default one press away where it has one, and the parts of the amount the company keeps
 * and the owner takes. Every page and dialog that edits a cost's share uses it, so the field works the same in each.
 */
const typed = defineModel<string>({ required: true })

const props = defineProps<{
  category: string
  /** The cost's amount, or null while none valid is typed, which leaves out the parts. */
  amount: Money | null
  /** Whether the field says what is wrong with a share that is not one. */
  showError: boolean
}>()

const { state } = useWorkbook()
const names = useDisplayNames()

const categoryDefault = computed(() => defaultShareOf(props.category, state.workbook?.categories ?? []))
const defaultText = computed(() => ownerShareText(categoryDefault.value) ?? '')
const share = computed(() => typedOwnerShare(typed.value))

const ownerPart = computed(() => (props.amount === null || share.value === undefined || share.value === null ? ZERO : ownerPartOf(props.amount, share.value)))

const defaultInWords = computed(() => {
  const category = names.value.category(props.category)
  return categoryDefault.value === null ? words.shareField.noDefault(category) : words.shareField.defaultIs(category, words.shareInWords(categoryDefault.value))
})
</script>

<template>
  <div class="flex flex-col gap-4">
    <UFormField :label="words.shareField.share" :help="defaultInWords" :error="showError && share === undefined ? words.shareField.shareError : false">
      <div class="flex flex-wrap items-center gap-2">
        <UInput v-model="typed" inputmode="numeric" :placeholder="words.shareField.none" class="w-28" :aria-label="words.shareField.shareLabel" data-testid="owner-share-input">
          <template #trailing><span class="text-muted">%</span></template>
        </UInput>
        <UButton
          v-if="categoryDefault !== null"
          :label="words.shareField.useDefault"
          color="neutral"
          variant="outline"
          size="sm"
          :disabled="typed.trim() === defaultText"
          data-testid="owner-share-default"
          @click="typed = defaultText"
        />
      </div>
    </UFormField>
    <dl v-if="amount !== null" class="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1.5 type-body sm:max-w-sm" data-testid="owner-share-split">
      <dt>{{ words.shareField.companyKeeps }}</dt>
      <dd class="text-end text-highlighted"><MoneyText :cents="subtractMoney(amount, ownerPart)" sign="magnitude" /></dd>
      <dt>{{ words.shareField.youTake }}</dt>
      <dd class="text-end text-highlighted"><MoneyText :cents="ownerPart" sign="magnitude" /></dd>
    </dl>
  </div>
</template>
