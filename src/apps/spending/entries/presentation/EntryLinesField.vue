<script setup lang="ts">
import { computed } from 'vue'

import EntryPartFields from './EntryPartFields.vue'
import type { LabelsAndEvents } from './useLabelsAndEvents'
import { words } from './words'
import { sourceOf } from '../../links/application/linkTargets'
import { words as linkWords } from '../../links/presentation/words'
import type { LineFiling } from '../../receipts/domain/receiptLines'
import EntryReceipt from '../../receipts/presentation/EntryReceipt.vue'
import { words as receiptWords } from '../../receipts/presentation/words'
import type { Category } from '../../workbook/domain/category'
import type { Receipt } from '../../workbook/domain/receipt'
import type { SharedCost } from '../../workbook/domain/sharedCost'
import type { TransactionItem } from '../../workbook/domain/transactionItem'
import type { CurrencyCode } from '../../../../shared/money/currencyCode'
import type { RecordId } from '../../../../shared/storage/domain/recordId'
import { words as uiWords } from '../../../../shared/ui/words'

/**
 * The parts of a split entry on its edit page whose amounts a receipt or a loan link fixed, each a part with a receipt line's
 * category and words, who it counts under and its labels and event, with the receipt and its Remove.
 */
const filings = defineModel<Record<string, LineFiling>>('filings', { required: true })
const payees = defineModel<Record<string, string>>('payees', { required: true })

const props = defineProps<{
  /** The parts as Save would file them. */
  lines: readonly TransactionItem[]
  categories: readonly Category[]
  sharedCosts: readonly { readonly sharedCost: SharedCost; readonly name: string }[]
  out: boolean
  currency: CurrencyCode
  entryPayee: string
  kit: LabelsAndEvents
  labelling: boolean
  receipt: Receipt | null
  /** Whether the entry stays on its account, which no pick on the page can change. */
  accountKept: boolean
  /** The id of the sentence saying what the parts are, which the account select names as why it stays. */
  noteId: string
  /** Why Save cannot file a changed receipt line, by the line's id. */
  refusals: ReadonlyMap<string, string>
  tried: boolean
}>()

/** Remove the receipt, with the action's name and its toast's title. */
const emit = defineEmits<{ remove: [action: string, title: string, key: 'remove-receipt'] }>()

/** What the entry's parts are: a receipt's lines, or the plan's interest and principal its link split it into. */
const note = computed(() => {
  if (props.receipt !== null) return props.accountKept ? receiptWords.splitNote : receiptWords.amountSplitNote
  const link = props.lines.find((line) => line.link !== null)?.link ?? null
  return link === null ? words.split.note : linkWords.splitNote[sourceOf(link.app)]
})

function refile(line: RecordId, filing: LineFiling | undefined): void {
  if (filing !== undefined) filings.value = { ...filings.value, [line]: filing }
}
</script>

<template>
  <div class="flex flex-col gap-4 sm:col-span-2" data-testid="spending-entry-lines">
    <p :id="noteId" class="type-aside">{{ note }}</p>
    <ol class="flex flex-col gap-5" :aria-label="uiWords.split.parts">
      <EntryPartFields
        v-for="(line, index) in lines"
        :key="line.id"
        :filing="filings[line.id]"
        :payee="payees[line.id] ?? line.payee"
        :line="line"
        :place="index + 1"
        :out="out"
        :currency="currency"
        :entry-payee="entryPayee"
        :categories="categories"
        :shared-costs="sharedCosts"
        :kit="kit"
        :labelling="labelling"
        :refusal="(tried && refusals.get(line.id)) || null"
        @update:filing="refile(line.id, $event)"
        @update:payee="payees = { ...payees, [line.id]: $event }"
      />
    </ol>
    <EntryReceipt v-if="receipt !== null" :receipt="receipt" @remove="emit('remove', receiptWords.remove, receiptWords.removed, 'remove-receipt')" />
  </div>
</template>
