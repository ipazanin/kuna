<script setup lang="ts">
import LabelsAndEventFields from './LabelsAndEventFields.vue'
import type { LabelsAndEvents } from './useLabelsAndEvents'
import { partAmountErrorId } from './usePartAmounts'
import { words } from './words'
import CountsUnderField from '../../payees/presentation/CountsUnderField.vue'
import type { LineFiling } from '../../receipts/domain/receiptLines'
import ReceiptLineFiling from '../../receipts/presentation/ReceiptLineFiling.vue'
import type { Category } from '../../workbook/domain/category'
import type { SharedCost } from '../../workbook/domain/sharedCost'
import { BY_DAYS } from '../../workbook/domain/event'
import type { TransactionItem } from '../../workbook/domain/transactionItem'
import NoteLine from '../../../../shared/ui/NoteLine.vue'

/** The fields under one part of a split entry on the entry's edit page: why its typed amount does not read, a receipt line's category and words, who the part counts under, and its labels and event. */
const filing = defineModel<LineFiling>('filing')
const payee = defineModel<string>('payee', { required: true })

defineProps<{
  line: TransactionItem
  /** How the line reads, which names its fields for a screen reader. */
  title: string
  entryPayee: string
  categories: readonly Category[]
  /** The shared costs the line's category picker offers. */
  sharedCosts: readonly { readonly sharedCost: SharedCost; readonly name: string }[]
  kit: LabelsAndEvents
  labelling: boolean
  /** Why Save cannot file the receipt line under its category, shown once saving was tried. */
  refusal: string | null
  /** Why the part's typed amount does not read, shown once saving was tried, which its amount field points to. */
  amountError: string | null
}>()
</script>

<template>
  <span class="flex min-w-0 flex-1 flex-col gap-1.5" data-testid="spending-entry-part-fields">
    <NoteLine v-if="amountError !== null" :id="partAmountErrorId(line)" tone="error" data-testid="spending-entry-part-amount-error">{{ amountError }}</NoteLine>
    <ReceiptLineFiling v-if="filing !== undefined" :model-value="filing" :categories="categories" :shared-costs="sharedCosts" :title="title" @update:model-value="filing = $event" />
    <NoteLine v-if="refusal !== null" tone="error" data-testid="spending-entry-line-refused">{{ refusal }}</NoteLine>
    <CountsUnderField v-model="payee" :entry-payee="entryPayee" :name="words.dialog.partCountsUnder(title)" compact />
    <LabelsAndEventFields
      v-if="labelling"
      compact
      :labels="kit.partLabels.value[line.id] ?? []"
      :event="kit.partEvents.value[line.id] ?? BY_DAYS"
      :kit="kit"
      :part="line.id"
      :filed-under="line.category"
      :labels-name="words.dialog.partLabels(title)"
      :event-name="words.dialog.partEvent(title)"
      testid="spending-entry-part"
      @update:labels="kit.labelPart(line.id, $event)"
      @update:event="kit.eventPart(line.id, $event)"
    />
  </span>
</template>
