<script setup lang="ts">
import { computed } from 'vue'
import UButton from '@nuxt/ui/components/Button.vue'
import USelectMenu from '@nuxt/ui/components/SelectMenu.vue'

import { entryCategoryChoices } from './categoryChoices'
import LabelsAndEventFields from './LabelsAndEventFields.vue'
import type { EntrySplitTyping } from './useEntrySplit'
import type { LabelsAndEvents } from './useLabelsAndEvents'
import { words } from './words'
import AccountMoneyText from '../../accounts/presentation/AccountMoneyText.vue'
import CountsUnderField from '../../payees/presentation/CountsUnderField.vue'
import { useSpendingBooks } from '../../workbook/application/spendingStore'
import { BY_DAYS } from '../../workbook/domain/event'
import { negateAccountMoney, typedAccountAmount } from '../../../../shared/money/accountMoney'
import type { AccountMoney } from '../../../../shared/money/accountMoney'
import type { CurrencyCode } from '../../../../shared/money/currencyCode'
import type { RecordId } from '../../../../shared/storage/domain/recordId'
import SplitEditor from '../../../../shared/ui/SplitEditor.vue'
import type { SplitField } from '../../../../shared/ui/splitFields'

/** The parts an entry is split into on its edit page, each with an amount, a category, who it counts under, an optional note, labels and an event. */
const parts = defineModel<SplitField<RecordId>[]>('parts', { required: true })
/** Who each part counts under by the field's id, blank for the entry's payee, and the parts whose picker is open. */
const payees = defineModel<Record<number, string>>('payees', { required: true })
const payeesOpen = defineModel<Record<number, boolean>>('payeesOpen', { required: true })

const props = defineProps<{
  typing: EntrySplitTyping
  kit: LabelsAndEvents
  out: boolean
  currency: CurrencyCode
  /** The entry's payee, whom a part counts under unless it names another. */
  payee: string
  tried: boolean
}>()

const store = useSpendingBooks()
const categories = computed(() => store.state.workbook?.categories ?? [])
/** The entry's amount above zero, or null where it follows what the parts add up to, so no part takes the rest. */
const whole = computed(() => props.typing.whole.value)
const shownWhole = computed(() => whole.value ?? props.typing.sum.value)
const signed = (amount: AccountMoney): AccountMoney => (props.out ? negateAccountMoney(amount) : amount)

function categoryOf(part: SplitField<RecordId>): RecordId | null {
  return categories.value.find((category) => category.id === part.category)?.id ?? null
}

const choicesOf = (part: SplitField<RecordId>) => entryCategoryChoices(categories.value, props.out ? 'out' : 'in', categoryOf(part), { sharedCosts: props.typing.partFiling.offers.value })
const labelsOf = (part: SplitField<RecordId>) => props.kit.partLabels.value[part.id] ?? []
</script>

<template>
  <div class="flex flex-col gap-4 sm:col-span-2" data-testid="spending-entry-split-parts">
    <p class="type-aside">{{ whole === null ? words.split.helpByParts : words.split.help }}</p>
    <SplitEditor
      v-model="parts"
      :whole-label="whole === null ? words.split.wholeOfParts : words.split.whole"
      :whole="whole"
      :typed="typedAccountAmount"
      :tried="tried"
      :category-error="typing.categoryError"
      :refusal="typing.refusal.value"
    >
      <template #whole>
        <AccountMoneyText :cents="signed(shownWhole)" :currency="currency" tone="flow" />
      </template>
      <template #category="{ field, invalid }">
        <USelectMenu
          v-model="field.category"
          :items="choicesOf(field)"
          value-key="value"
          :placeholder="words.dialog.pickCategory"
          :color="invalid ? 'error' : 'neutral'"
          :highlight="invalid"
          class="w-full"
          data-testid="split-part-category"
        />
      </template>
      <template #rest="{ cents }">
        <AccountMoneyText :cents="cents" :currency="currency" />
      </template>
      <template #tools>
        <UButton
          :label="words.split.halfAndHalf"
          icon="i-lucide-divide"
          color="neutral"
          variant="outline"
          size="sm"
          :disabled="shownWhole <= 0"
          data-testid="split-half-and-half"
          @click="typing.halve(shownWhole)"
        />
      </template>
      <template #beside="{ field, place }">
        <CountsUnderField
          :open="payeesOpen[field.id] ?? false"
          :model-value="payees[field.id] ?? ''"
          :entry-payee="payee"
          :name="words.split.partCountsUnder(place)"
          @update:open="payeesOpen = { ...payeesOpen, [field.id]: $event }"
          @update:model-value="payees = { ...payees, [field.id]: $event }"
        />
      </template>
      <template v-if="kit.labelling.value" #part="{ field, place }">
        <LabelsAndEventFields
          :labels="labelsOf(field)"
          :event="kit.partEvents.value[field.id] ?? BY_DAYS"
          :kit="kit"
          :part="field.id"
          :filed-under="field.category"
          :labels-name="words.split.partLabels(place)"
          :event-name="words.split.partEvent(place)"
          testid="split-part"
          @update:labels="kit.labelPart(field.id, $event)"
          @update:event="kit.eventPart(field.id, $event)"
        />
      </template>
    </SplitEditor>
    <p class="type-aside">{{ words.split.sign }}</p>
  </div>
</template>
