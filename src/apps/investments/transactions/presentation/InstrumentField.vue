<script setup lang="ts">
import { computed, inject } from 'vue'
import UButton from '@nuxt/ui/components/Button.vue'
import UFormField from '@nuxt/ui/components/FormField.vue'

import { usePhoneLayout } from '../../../../shared/layout/viewport'
import OptionalSelect from '../../../../shared/ui/OptionalSelect.vue'
import { listingLine } from '../../holdings/presentation/holdingText'
import type { InvestmentBook } from '../../workbook/domain/investmentBook'
import { NEW_RECORD_PAGES } from './heldTransaction'
import type { PickedField } from './heldTransaction'
import { words } from './words'

/** One of the file's instruments by its id, found by name, symbol or ISIN, or a new one added on its own page and picked on the way back. */
const instrument = defineModel<string>({ required: true })

const props = defineProps<{
  label: string
  error: string | false
  book: InvestmentBook
  /** The transaction's field a new holding goes into. */
  field: Extract<PickedField, 'instrument' | 'received'>
  /** Whether no holding is a choice too, as for interest. */
  optional?: boolean
  testId: string
}>()

const pages = inject(NEW_RECORD_PAGES, null)
/** On a phone New holding shows its icon alone, so the field keeps room for its search's placeholder. */
const phone = usePhoneLayout()
const items = computed(() => props.book.instruments.map((candidate) => ({ label: candidate.name, value: candidate.id as string, description: listingLine(candidate), isin: candidate.isin ?? '' })))
</script>

<template>
  <UFormField :label="label" v-bind="pages === null ? {} : { help: words.fields.holdingHelp }" :error="error" class="sm:col-span-2">
    <div class="flex items-center gap-2">
      <OptionalSelect
        v-model="instrument"
        :items="items"
        :none="optional ? words.fields.noHolding : words.fields.pickHolding"
        :search="words.fields.holdingSearch"
        :clearable="optional"
        :filter-fields="['label', 'description', 'isin']"
        class="min-w-0 flex-1"
        :data-testid="testId"
      />
      <UButton
        v-if="pages !== null"
        :to="pages.holding(field)"
        v-bind="phone ? {} : { label: words.fields.newHolding }"
        :aria-label="words.fields.newHolding"
        icon="i-lucide-plus"
        color="neutral"
        variant="outline"
        class="shrink-0"
        :data-testid="`${testId}-new`"
      />
    </div>
  </UFormField>
</template>
