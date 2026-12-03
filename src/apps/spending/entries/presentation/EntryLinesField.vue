<script setup lang="ts">
import { computed } from 'vue'
import UButton from '@nuxt/ui/components/Button.vue'

import EntryPartFields from './EntryPartFields.vue'
import PartAmountField from './PartAmountField.vue'
import type { LabelsAndEvents } from './useLabelsAndEvents'
import type { PartAmounts } from './usePartAmounts'
import { words } from './words'
import { sourceOf } from '../../links/application/linkTargets'
import { words as linkWords } from '../../links/presentation/words'
import type { LineFiling } from '../../receipts/domain/receiptLines'
import EntryReceipt from '../../receipts/presentation/EntryReceipt.vue'
import RowLines from '../../receipts/presentation/RowLines.vue'
import { words as receiptWords } from '../../receipts/presentation/words'
import { useSpendingBooks } from '../../workbook/application/spendingStore'
import type { Category } from '../../workbook/domain/category'
import type { Receipt } from '../../workbook/domain/receipt'
import type { SharedCost } from '../../workbook/domain/sharedCost'
import type { TransactionItem } from '../../workbook/domain/transactionItem'
import type { CurrencyCode } from '../../../../shared/money/currencyCode'
import type { RecordId } from '../../../../shared/storage/domain/recordId'
import { useRecordWrites } from '../../../../shared/storage/presentation/useRecordWrites'

/**
 * The parts of a split entry on its edit page, each with its typed amount where the entry's amount follows them, a receipt line's
 * category and words, who it counts under and its labels and event, with the receipt or Change the split and Remove the split.
 */
const filings = defineModel<Record<string, LineFiling>>('filings', { required: true })
const payees = defineModel<Record<string, string>>('payees', { required: true })

const props = defineProps<{
  /** The parts as Save would file them. */
  lines: readonly TransactionItem[]
  /** The categories with the one In a shared cost a pick may add. */
  filingCategories: readonly Category[]
  categories: readonly Category[]
  sharedCosts: readonly { readonly sharedCost: SharedCost; readonly name: string }[]
  homes: ReadonlyMap<RecordId, string>
  currency: CurrencyCode
  entryPayee: string
  parts: PartAmounts
  kit: LabelsAndEvents
  labelling: boolean
  receipt: Receipt | null
  /** Why Save cannot file a changed receipt line, by the line's id. */
  refusals: ReadonlyMap<string, string>
  tried: boolean
}>()

const emit = defineEmits<{ change: []; remove: [title: string, key: 'remove-split' | 'remove-receipt'] }>()

const writes = useRecordWrites(useSpendingBooks())

/** What the entry's parts are: a receipt's lines, the plan's interest and principal its link split it into, or parts you made. */
const note = computed(() => {
  if (props.receipt !== null) return receiptWords.splitNote
  if (props.parts.editable.value) return words.split.noteByParts
  const link = props.lines.some((line) => line.splitByLink) ? (props.lines.find((line) => line.link !== null)?.link ?? null) : null
  return link === null ? words.split.note : linkWords.splitNote[sourceOf(link.app)]
})

function refile(line: RecordId, filing: LineFiling | undefined): void {
  if (filing !== undefined) filings.value = { ...filings.value, [line]: filing }
}
</script>

<template>
  <div class="flex flex-col items-start gap-2 sm:col-span-2" data-testid="spending-entry-lines">
    <p class="type-caption">{{ note }}</p>
    <RowLines :lines="lines" :categories="filingCategories" :currency="currency" :homes="homes" class="w-full">
      <template v-if="parts.editable.value" #amount="{ line, title }">
        <PartAmountField :parts="parts" :line="line" :title="title" :tried="tried" />
      </template>
      <template #line="{ line, title }">
        <EntryPartFields
          :filing="filings[line.id]"
          :amount-error="(tried && parts.errorOf(line)) || null"
          :payee="payees[line.id] ?? line.payee"
          :line="line"
          :title="title"
          :entry-payee="entryPayee"
          :categories="categories"
          :shared-costs="sharedCosts"
          :kit="kit"
          :labelling="labelling"
          :refusal="(tried && refusals.get(line.id)) || null"
          @update:filing="refile(line.id, $event)"
          @update:payee="payees = { ...payees, [line.id]: $event }"
        />
      </template>
    </RowLines>
    <EntryReceipt v-if="receipt !== null" :receipt="receipt" @remove="emit('remove', receiptWords.removed, 'remove-receipt')" />
    <div v-else class="flex flex-wrap gap-2">
      <UButton :label="words.split.change" icon="i-lucide-split" color="neutral" variant="outline" data-testid="spending-entry-change-split" @click="emit('change')" />
      <UButton
        :label="words.split.remove"
        icon="i-lucide-x"
        color="neutral"
        variant="outline"
        :loading="writes.saving('remove-split')"
        :disabled="writes.refused.value"
        data-testid="spending-entry-remove-split"
        @click="emit('remove', words.split.removed, 'remove-split')"
      />
    </div>
  </div>
</template>
