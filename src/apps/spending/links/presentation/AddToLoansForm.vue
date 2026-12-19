<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import UFormField from '@nuxt/ui/components/FormField.vue'
import UInput from '@nuxt/ui/components/Input.vue'
import USelect from '@nuxt/ui/components/Select.vue'
import { useToast } from '@nuxt/ui/composables/useToast'

import { addAndLink } from '../application/linkWithRecord'
import type { LinkStep } from '../application/linkWithRecord'
import { addLoansMovement } from '../application/loanTargets'
import type { ShownTarget } from '../application/linkTargets'
import { movementKindsFor } from '../domain/linkTarget'
import type { InformalLoanTarget, LinkTarget, MovementKind } from '../domain/linkTarget'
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
import ChoiceButtons from '../../../../shared/ui/ChoiceButtons.vue'
import DayField from '../../../../shared/ui/DayField.vue'
import FormGrid from '../../../../shared/ui/FormGrid.vue'
import MoneyInput from '../../../../shared/ui/MoneyInput.vue'
import { fold } from '../../../../shared/text/fold'
import { language } from '../../../../shared/text/language'
import { useTried } from '../../../../shared/ui/useTried'

/**
 * Adds a movement to an informal loan in Loans from an entry and links the entry to it, with one Undo for both. The entry's
 * edit page holds the fields in its own form and calls `save`, and `saving` is true while either write runs.
 */
const props = defineProps<{
  /** The entry as the file holds it, or as typed while it is added. */
  entry: Transaction
  /** True when the entry has parts, which the link replaces with one under Loan principal. */
  split: boolean
  currency: CurrencyCode
  loans: readonly (ShownTarget & InformalLoanTarget)[]
  categories: readonly Category[]
  /** How the entry is linked to the movement, in the write Undo takes back with it. A new entry is added with its link there. Left out, `linkEntry`. */
  link?: LinkStep<LinkTarget> | undefined
}>()

const saving = defineModel<boolean>('saving', { default: false })

const store = useSpendingBooks()
const toast = useToast()

/** The loan whose counterparty the payee names, or none. */
function namedLoan(): string {
  const payee = fold(props.entry.payee)
  return props.loans.find((loan) => fold(loan.counterparty) !== '' && payee.includes(fold(loan.counterparty)))?.link.key ?? ''
}

const loanKey = ref(namedLoan())
const loan = computed(() => props.loans.find((candidate) => candidate.link.key === loanKey.value) ?? null)
const kinds = computed((): readonly MovementKind[] => (loan.value === null ? [] : movementKindsFor(props.entry.amount, loan.value.direction)))
const kind = ref<MovementKind>('borrowed')
watch(
  kinds,
  (offered) => {
    if (!offered.includes(kind.value)) kind.value = offered[0] ?? 'borrowed'
  },
  { immediate: true },
)
const date = ref<string>(props.entry.date)
const amount = ref(props.currency === EURO ? amountForTyping(absAccountMoney(props.entry.amount)) : '')
const note = ref('')
const { tried, markTried } = useTried()

const loanItems = computed(() => props.loans.map((candidate) => ({ label: candidate.name, value: candidate.link.key, description: candidate.counterparty })))
const kindOptions = computed(() => kinds.value.map((value) => ({ value, label: words.add.kinds[value] })))
const day = computed(() => parseCivilDate(date.value))
const typed = computed(() => {
  const cents = typedAmount(amount.value)
  return cents === null || cents <= 0 ? null : cents
})
const errors = computed(() => ({
  loan: loan.value === null ? words.add.pickLoan : null,
  date: day.value === null ? spendingWords.form.aDate(civilDate(2026, 3, 15)) : null,
  amount: typed.value === null ? words.add.anAmount : null,
}))

/** Adds the movement and links the entry, and answers whether the entry ended up linked or added beside a movement it could not link to. */
async function save(): Promise<boolean> {
  markTried()
  const picked = loan.value
  const on = day.value
  const euros = typed.value
  if (picked === null || on === null || euros === null || saving.value) return false
  saving.value = true
  try {
    const place = { currency: props.currency, categories: props.categories, language, notes: noteWords.notes }
    const titles = { added: words.add.inLoans, linked: words.linked }
    const movement = { day: on, kind: kind.value, amount: euros, note: note.value.trim() }
    const result = await addAndLink(store, props.entry, () => addLoansMovement(picked, movement, titles.added), place, titles, props.link)
    return toastAddedAndLinked(toast, result, words.add)
  } finally {
    saving.value = false
  }
}

defineExpose({ save })
</script>

<template>
  <FormGrid data-testid="spending-add-to-loans">
    <p v-if="split" class="type-caption" data-testid="spending-add-to-loans-replaces">{{ words.replacesParts }}</p>
    <UFormField :label="words.add.loan" :error="(tried && errors.loan) || false" class="sm:col-span-2">
      <USelect v-model="loanKey" :items="loanItems" :placeholder="words.add.pickLoan" class="w-full" data-testid="spending-add-to-loans-loan" />
    </UFormField>
    <UFormField v-if="kindOptions.length > 1" :label="words.add.kind" class="sm:col-span-2">
      <ChoiceButtons v-model="kind" :options="kindOptions" :label="words.add.kind" data-testid="spending-add-to-loans-kind" />
    </UFormField>
    <UFormField :label="spendingWords.form.amountIn(EURO)" :error="(tried && errors.amount) || false">
      <MoneyInput v-model="amount" :placeholder="spendingWords.form.amountPlaceholder" class="w-full" data-testid="spending-add-to-loans-amount" />
    </UFormField>
    <UFormField :label="spendingWords.form.date" :error="(tried && errors.date) || false">
      <DayField v-model="date" class="w-full" data-testid="spending-add-to-loans-date" />
    </UFormField>
    <UFormField :label="spendingWords.form.note" class="sm:col-span-2">
      <UInput v-model="note" class="w-full" data-testid="spending-add-to-loans-note" />
    </UFormField>
  </FormGrid>
</template>
