<script setup lang="ts">
import { computed, ref } from 'vue'
import UFormField from '@nuxt/ui/components/FormField.vue'
import UInput from '@nuxt/ui/components/Input.vue'
import USelect from '@nuxt/ui/components/Select.vue'
import { useToast } from '@nuxt/ui/composables/useToast'

import { addAndLink } from '../application/linkWithRecord'
import type { LinkStep } from '../application/linkWithRecord'
import { companyTargets } from '../application/companyTargets'
import { startingCostCategory } from '../domain/linkTarget'
import type { LinkTarget } from '../domain/linkTarget'
import { addCompanyCost } from '../../company/application/companyFacts'
import type { CompanyCostCategory } from '../../company/application/companyFacts'
import { toastAddedAndLinked } from './addedAndLinkedToasts'
import { words } from './words'
import { words as noteWords } from '../application/words'
import { useSpendingBooks } from '../../workbook/application/spendingStore'
import type { Category } from '../../workbook/domain/category'
import type { Transaction } from '../../workbook/domain/transaction'
import { words as spendingWords } from '../../words'
import { civilDate, parseCivilDate } from '../../../../shared/calendar/civilDate'
import { absAccountMoney } from '../../../../shared/money/accountMoney'
import { EURO } from '../../../../shared/money/currencyCode'
import type { CurrencyCode } from '../../../../shared/money/currencyCode'
import { amountForTyping, typedAmount } from '../../../../shared/money/typedAmount'
import DayField from '../../../../shared/ui/DayField.vue'
import FormGrid from '../../../../shared/ui/FormGrid.vue'
import MoneyInput from '../../../../shared/ui/MoneyInput.vue'
import { language } from '../../../../shared/text/language'
import { useTried } from '../../../../shared/ui/useTried'

/**
 * Adds a cost you paid for your company to Company as an owner advance from an entry of money out, then files the entry
 * under For the company, linked to it, with one Undo for both. The entry's edit page holds the fields in its own form and calls
 * `save`, and `saving` is true while either write runs.
 */
const props = defineProps<{
  entry: Transaction
  /** True when the entry has parts, which the link replaces with one under For the company. */
  split: boolean
  currency: CurrencyCode
  /** Company's categories a cost the owner paid may count in. */
  costCategories: readonly CompanyCostCategory[]
  /** Spending's categories, which For the company is found in or added to. */
  categories: readonly Category[]
  /** How the entry is linked to the cost, in the write Undo takes back with it. A new entry is added with its link there. Left out, `linkEntry`. */
  link?: LinkStep<LinkTarget> | undefined
}>()

const saving = defineModel<boolean>('saving', { default: false })

const store = useSpendingBooks()
const toast = useToast()

const advances = companyTargets().flatMap(({ targets }) => (targets === null || typeof targets === 'string' ? [] : targets.filter((target) => target.kind === 'owner-advance')))
const categorySlug = ref(startingCostCategory(props.costCategories, advances, props.entry.payee)?.slug ?? '')
const costCategory = computed(() => props.costCategories.find((candidate) => candidate.slug === categorySlug.value) ?? null)
const date = ref<string>(props.entry.date)
const amount = ref(amountForTyping(absAccountMoney(props.entry.amount)))
const description = ref(props.entry.payee)
const { tried, markTried } = useTried()

const categoryItems = computed(() => props.costCategories.map((candidate) => ({ label: candidate.name, value: candidate.slug })))
const day = computed(() => parseCivilDate(date.value))
const typed = computed(() => {
  const cents = typedAmount(amount.value)
  return cents === null || cents <= 0 ? null : cents
})
const errors = computed(() => ({
  category: costCategory.value === null ? words.company.add.pickCategory : null,
  date: day.value === null ? spendingWords.form.aDate(civilDate(2026, 3, 15)) : null,
  amount: typed.value === null ? words.company.add.anAmount : null,
}))

/** Adds the cost and links the entry, and answers whether the entry ended up linked or added beside a cost it could not link to. */
async function save(): Promise<boolean> {
  markTried()
  const category = costCategory.value
  const on = day.value
  const euros = typed.value
  if (category === null || on === null || euros === null || saving.value) return false
  saving.value = true
  try {
    const place = { currency: props.currency, categories: props.categories, language, notes: noteWords.notes }
    const titles = { added: words.company.add.inCompany, linked: words.linked }
    const cost = { day: on, amount: euros, description: description.value.trim(), category }
    const result = await addAndLink(store, props.entry, () => addCompanyCost(cost, titles.added), place, titles, props.link)
    return toastAddedAndLinked(toast, result, words.company.add)
  } finally {
    saving.value = false
  }
}

defineExpose({ save })
</script>

<template>
  <FormGrid data-testid="spending-add-to-company">
    <p v-if="split" class="type-caption" data-testid="spending-add-to-company-replaces">{{ words.replacesParts }}</p>
    <UFormField :label="spendingWords.form.date" :error="(tried && errors.date) || false">
      <DayField v-model="date" class="w-full" data-testid="spending-add-to-company-date" />
    </UFormField>
    <UFormField :label="spendingWords.form.amountIn(EURO)" :error="(tried && errors.amount) || false">
      <MoneyInput v-model="amount" :placeholder="spendingWords.form.amountPlaceholder" class="w-full" data-testid="spending-add-to-company-amount" />
    </UFormField>
    <UFormField :label="words.company.add.category" :error="(tried && errors.category) || false" :help="words.company.add.categoryHelp" class="sm:col-span-2">
      <USelect v-model="categorySlug" :items="categoryItems" :placeholder="words.company.add.pickCategory" class="w-full" data-testid="spending-add-to-company-category" />
    </UFormField>
    <UFormField :label="words.company.add.description" class="sm:col-span-2">
      <UInput v-model="description" class="w-full" data-testid="spending-add-to-company-description" />
    </UFormField>
  </FormGrid>
</template>
