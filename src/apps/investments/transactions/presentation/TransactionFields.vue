<script setup lang="ts">
import { computed } from 'vue'
import UFormField from '@nuxt/ui/components/FormField.vue'
import UInput from '@nuxt/ui/components/Input.vue'

import type { InvestmentBook } from '../../workbook/domain/investmentBook'
import CashFields from './CashFields.vue'
import ExchangeFields from './ExchangeFields.vue'
import IncomeFields from './IncomeFields.vue'
import PriceFields from './PriceFields.vue'
import SpinOffFields from './SpinOffFields.vue'
import SplitFields from './SplitFields.vue'
import TradeFields from './TradeFields.vue'
import TradeSummary from './TradeSummary.vue'
import TransferFields from './TransferFields.vue'
import type { TransactionForm } from './useTransactionForm'
import { words } from './words'
import ChoiceButtons from '../../../../shared/ui/ChoiceButtons.vue'
import FormGrid from '../../../../shared/ui/FormGrid.vue'

/** What happened, then the fields its kind takes, the rate and the note, and for a trade what it does to the account. */
const props = defineProps<{
  form: TransactionForm
  book: InvestmentBook
  tried: boolean
}>()

const happeningOptions = computed(() => props.form.happenings.value.map((value) => ({ value, label: words.form.happenings[value] })))
// The form's own reactive fields, bound as each kind's model so its fields write into them.
const { texts: typedTexts, rateTyped } = props.form
const texts = computed({
  get: () => typedTexts.value,
  set: (typed) => Object.assign(typedTexts.value, typed),
})
</script>

<template>
  <div v-if="form.happenings.value.length > 1" class="mb-5">
    <p class="mb-2 type-label">{{ words.form.happened }}</p>
    <ChoiceButtons v-model="texts.happened" :options="happeningOptions" :label="words.form.happened" data-testid="transaction-happened" />
  </div>
  <FormGrid data-testid="transaction-form" :data-kind="form.kind.value">
    <TradeFields v-if="form.kind.value === 'trade'" v-model="texts" :book="book" :errors="form.errors.value" :tried="tried" />
    <IncomeFields v-else-if="form.kind.value === 'income'" v-model="texts" :book="book" :errors="form.errors.value" :tried="tried" />
    <CashFields v-else-if="form.kind.value === 'cash-movement'" v-model="texts" :book="book" :errors="form.errors.value" :tried="tried" />
    <ExchangeFields v-else-if="form.kind.value === 'exchange'" v-model="texts" :book="book" :errors="form.errors.value" :tried="tried" />
    <TransferFields v-else-if="form.kind.value === 'transfer'" v-model="texts" :book="book" :errors="form.errors.value" :tried="tried" />
    <SplitFields v-else-if="form.kind.value === 'split'" v-model="texts" :book="book" :errors="form.errors.value" :tried="tried" />
    <SpinOffFields v-else-if="form.kind.value === 'spin-off'" v-model="texts" :book="book" :errors="form.errors.value" :tried="tried" />
    <PriceFields v-else v-model="texts" :book="book" :errors="form.errors.value" :tried="tried" />
    <UFormField v-if="form.currencyOfRate.value !== null" :label="words.fields.ratePer(form.currencyOfRate.value)" :help="form.rateHelp.value" :error="(tried && form.errors.value.rate) || false">
      <UInput v-model="texts.rate" inputmode="decimal" class="w-full" data-testid="transaction-rate" @update:model-value="rateTyped = true" />
    </UFormField>
    <UFormField :label="words.fields.note" :help="words.fields.noteHelp" :error="(tried && form.errors.value.note) || false" class="sm:col-span-2">
      <UInput v-model="texts.note" class="w-full" data-testid="transaction-note" />
    </UFormField>
  </FormGrid>
  <TradeSummary
    v-if="form.preview.value !== null"
    :preview="form.preview.value.figures"
    :trade="form.preview.value.trade"
    :instrument="form.preview.value.instrument"
    :account="form.preview.value.account"
  />
</template>
