<script setup lang="ts">
import { computed } from 'vue'
import UInput from '@nuxt/ui/components/Input.vue'
import USelectMenu from '@nuxt/ui/components/SelectMenu.vue'

import { entryCategoryChoices } from './categoryChoices'
import LabelsAndEventFields from './LabelsAndEventFields.vue'
import { holdsChoices } from './useLabelsAndEvents'
import type { LabelsAndEvents } from './useLabelsAndEvents'
import { words } from './words'
import AccountMoneyText from '../../accounts/presentation/AccountMoneyText.vue'
import CountsUnderField from '../../payees/presentation/CountsUnderField.vue'
import { lineFilingOf } from '../../receipts/domain/receiptLines'
import type { LineFiling } from '../../receipts/domain/receiptLines'
import { words as receiptWords } from '../../receipts/presentation/words'
import type { Category } from '../../workbook/domain/category'
import type { SharedCost } from '../../workbook/domain/sharedCost'
import { BY_DAYS } from '../../workbook/domain/event'
import type { TransactionItem } from '../../workbook/domain/transactionItem'
import { negateAccountMoney } from '../../../../shared/money/accountMoney'
import type { CurrencyCode } from '../../../../shared/money/currencyCode'
import SplitPart from '../../../../shared/ui/SplitPart.vue'
import { words as uiWords } from '../../../../shared/ui/words'

/**
 * One part of a split entry on its edit page whose amount a receipt or a loan link fixed. A receipt line's category and note
 * change here, and so do who any part counts under and its labels and event.
 */
const filing = defineModel<LineFiling>('filing')
const payee = defineModel<string>('payee', { required: true })

const props = defineProps<{
  line: TransactionItem
  /** The part's place in the split, from 1. */
  place: number
  out: boolean
  currency: CurrencyCode
  entryPayee: string
  categories: readonly Category[]
  /** The shared costs the line's category picker offers. */
  sharedCosts: readonly { readonly sharedCost: SharedCost; readonly name: string }[]
  kit: LabelsAndEvents
  labelling: boolean
  /** Why Save cannot file the receipt line under its category, shown once saving was tried. */
  refusal: string | null
}>()

const picked = computed(() => filing.value ?? lineFilingOf(props.line))
const held = computed(() => props.categories.find((category) => category.id === picked.value.category)?.id ?? null)
const choices = computed(() => entryCategoryChoices(props.categories, props.out ? 'out' : 'in', held.value, { sharedCosts: props.sharedCosts }))
/** The part's amount signed as the entry is, so a part of money out reads above zero as on Add. */
const shownAmount = computed(() => (props.out ? negateAccountMoney(props.line.amount) : props.line.amount))
const fixedCategoryName = computed(() => props.categories.find((category) => category.id === props.line.category)?.name ?? '')
const labels = computed(() => props.kit.partLabels.value[props.line.id] ?? [])
const event = computed(() => props.kit.partEvents.value[props.line.id] ?? BY_DAYS)
/** A receipt line's labels and event fold behind More while they hold nothing. A linked part's stay open. */
const moreFolded = computed(() => filing.value !== undefined && !holdsChoices({ labels: labels.value, event: event.value }))

function refile(change: Partial<LineFiling>): void {
  if (filing.value !== undefined) filing.value = { ...filing.value, ...change }
}
</script>

<template>
  <SplitPart
    :place="place"
    :category-error="refusal"
    :figure="{ label: uiWords.split.amount, testid: 'spending-entry-part-amount' }"
    :fixed-category="filing === undefined ? fixedCategoryName : null"
    :fixed-note="filing === undefined && line.note !== '' ? line.note : null"
    :more-folded="moreFolded"
  >
    <template #figure>
      <AccountMoneyText :cents="shownAmount" :currency="currency" />
    </template>
    <template v-if="filing !== undefined" #category>
      <USelectMenu
        :model-value="picked.category"
        :items="choices"
        value-key="value"
        :color="refusal === null ? 'neutral' : 'error'"
        :highlight="refusal !== null"
        class="w-full"
        data-testid="spending-entry-line-category"
        @update:model-value="refile({ category: $event ?? '' })"
      />
    </template>
    <template #beside>
      <CountsUnderField v-model="payee" :entry-payee="entryPayee" :name="words.split.partCountsUnder(place)" />
    </template>
    <template v-if="filing !== undefined" #note>
      <UInput :model-value="picked.note" :placeholder="receiptWords.lineNotePlaceholder" class="w-full" data-testid="spending-entry-line-note" @update:model-value="refile({ note: String($event) })" />
    </template>
    <template v-if="labelling" #more>
      <LabelsAndEventFields
        :labels="labels"
        :event="event"
        :kit="kit"
        :part="line.id"
        :filed-under="line.category"
        :labels-name="words.split.partLabels(place)"
        :event-name="words.split.partEvent(place)"
        testid="spending-entry-part"
        @update:labels="kit.labelPart(line.id, $event)"
        @update:event="kit.eventPart(line.id, $event)"
      />
    </template>
  </SplitPart>
</template>
