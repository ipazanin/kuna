<script setup lang="ts">
import { computed, ref, useId, useTemplateRef, watch } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import UButton from '@nuxt/ui/components/Button.vue'
import UFormField from '@nuxt/ui/components/FormField.vue'
import UInput from '@nuxt/ui/components/Input.vue'
import URadioGroup from '@nuxt/ui/components/RadioGroup.vue'
import USwitch from '@nuxt/ui/components/Switch.vue'

import { INFORMAL_LOAN_WRITES, newInformalLoan, removeInformalLoan } from '../application/informalLoanWrites'
import { movementEntries, owningEntryAmong } from '../application/movementEntries'
import { INFORMAL_LOAN_EDIT_ROUTE, informalLoanLink, informalLoanNamed, LOANS_OVERVIEW_ROUTE } from '../../overview/presentation/loanLinks'
import { useLoansBooks } from '../../workbook/application/loansStore'
import { checkedExpectedPlan } from '../domain/expectedPlan'
import type { InformalLoan } from '../../workbook/domain/informalLoan'
import { civilDate, dayOfMonth, parseCivilDate } from '../../../../shared/calendar/civilDate'
import { plainAmount } from '../../../../shared/money/money'
import { typedAmount } from '../../../../shared/money/typedAmount'
import { typedCount } from '../../../../shared/text/typedCount'
import { useRecordWrites } from '../../../../shared/storage/presentation/useRecordWrites'
import DayField from '../../../../shared/ui/DayField.vue'
import EditPage from '../../../../shared/ui/EditPage.vue'
import FormGrid from '../../../../shared/ui/FormGrid.vue'
import MoneyInput from '../../../../shared/ui/MoneyInput.vue'
import NoteLine from '../../../../shared/ui/NoteLine.vue'
import { detailsStateOf, useHeldRecord } from '../../../../shared/ui/detailsPage'
import { words as loansWords } from '../../words'
import { words } from './words'
import { useTried } from '../../../../shared/ui/useTried'

/**
 * Adds money owed between people, with no interest, or edits the loan `?loan=` names: who owes whom, from when, how much at the start,
 * and what the borrower means to repay each month. A loan holding a movement someone else paid for you keeps who owes, and is deleted only once that entry in Spending is.
 */
const store = useLoansBooks()
const { state } = store
const writes = useRecordWrites(store)
const route = useRoute()
const page = useTemplateRef('page')

const DIRECTIONS = [
  { label: words.loanForm.youOweThem, value: 'you-owe' },
  { label: words.loanForm.theyOweYou, value: 'owed-to-you' },
]

const adding = computed(() => route.path !== INFORMAL_LOAN_EDIT_ROUTE)
const deleting = ref(false)
const { record: book } = useHeldRecord(
  () => (adding.value || state.workbook === null ? null : informalLoanNamed(state.workbook, route.query.loan)),
  () => deleting.value,
)
const owner = computed(() => (book.value === null ? null : owningEntryAmong(movementEntries(), book.value.movements)))
const ownedNoteId = useId()
const ownedNote = computed(() => (owner.value === null ? undefined : ownedNoteId))
const pageState = computed(() => detailsStateOf(state, adding.value || book.value !== null))
const back = computed(() => (adding.value || book.value === null ? { to: LOANS_OVERVIEW_ROUTE, label: words.allLoans } : { to: informalLoanLink(book.value.loan), label: book.value.loan.name }))
const missing = { title: words.informalLoan, line: words.missing, icon: 'i-lucide-handshake' }

const name = ref('')
const counterparty = ref('')
const direction = ref<InformalLoan['direction']>('you-owe')
const opening = ref('')
const start = ref('')
const note = ref('')
const planned = ref(false)
const planMonthly = ref('')
const planFrom = ref('')
const planDay = ref('')
const { tried, markTried } = useTried()

const typedFields = computed(() =>
  JSON.stringify([name.value, counterparty.value, direction.value, opening.value, start.value, note.value, planned.value, planMonthly.value, planFrom.value, planDay.value]),
)
const startFields = ref('')

watch(
  () => book.value?.loan.id,
  () => {
    const loan = book.value?.loan ?? null
    name.value = loan?.name ?? ''
    counterparty.value = loan?.counterparty ?? ''
    direction.value = loan?.direction ?? 'you-owe'
    opening.value = loan === null ? '' : plainAmount(loan.openingBalance)
    start.value = loan?.start ?? ''
    note.value = loan?.note ?? ''
    const expected = loan?.expected ?? null
    planned.value = expected !== null
    planMonthly.value = expected === null ? '' : plainAmount(expected.monthly)
    planFrom.value = expected?.from ?? ''
    planDay.value = expected === null ? '' : String(expected.day)
    startFields.value = typedFields.value
  },
  { immediate: true },
)
const changed = computed(() => typedFields.value !== startFields.value)

watch(planFrom, (from) => {
  const day = parseCivilDate(from)
  if (day !== null && planDay.value === '') planDay.value = String(dayOfMonth(day))
})

const openingBalance = computed(() => typedAmount(opening.value))
const startDay = computed(() => parseCivilDate(start.value))

const plan = computed(() => {
  const { expected, faults } = checkedExpectedPlan(typedAmount(planMonthly.value), parseCivilDate(planFrom.value), typedCount(planDay.value), startDay.value)
  const errors = {
    monthly: faults.monthly ? loansWords.form.anAmount : null,
    from: faults.from ? words.loanForm.planFromError : null,
    day: faults.day ? words.loanForm.planDayError : null,
  }
  return { expected, errors }
})

const errors = computed(() => ({
  name: name.value.trim() === '' ? words.loanForm.nameError : null,
  opening: openingBalance.value === null ? words.loanForm.openingError : null,
  start: startDay.value === null ? loansWords.form.aDate(civilDate(2025, 3, 1)) : null,
  ...(planned.value ? plan.value.errors : {}),
}))

async function save(): Promise<void> {
  markTried()
  const day = startDay.value
  if (Object.values(errors.value).some((error) => error !== null) || day === null || openingBalance.value === null) return
  const typed = newInformalLoan({
    name: name.value,
    counterparty: counterparty.value,
    direction: direction.value,
    openingBalance: openingBalance.value,
    start: day,
    note: note.value,
    expected: planned.value ? plan.value.expected : null,
  })
  const editing = book.value
  if (editing === null) {
    if (await writes.write(words.loanForm.added, (unit) => unit.of(INFORMAL_LOAN_WRITES).add(typed), { failedTitle: loansWords.form.notAdded })) page.value?.leaveTo(informalLoanLink(typed))
    return
  }
  if (await writes.write(words.loanForm.saved, (unit) => unit.of(INFORMAL_LOAN_WRITES).change(editing.loan, { ...typed, id: editing.loan.id }), { failedTitle: loansWords.form.notSaved }))
    page.value?.leave(informalLoanLink(editing.loan))
}

async function remove(): Promise<void> {
  const shown = book.value
  const records = state.records
  if (shown === null || records === null) return
  deleting.value = true
  if (await writes.write(words.loanForm.deleted, (unit) => removeInformalLoan(unit, records, shown.loan), { key: 'delete', failedTitle: loansWords.form.notDeleted }))
    page.value?.leaveTo(LOANS_OVERVIEW_ROUTE)
  else deleting.value = false
}
</script>

<template>
  <EditPage
    ref="page"
    :back="back"
    :state="pageState"
    :title="adding ? words.loanForm.addTitle : words.loanForm.editTitle"
    :description="adding ? words.loanForm.description : (book?.loan.name ?? '')"
    :missing="missing"
    form-id="informal-loan"
    :changed="changed && !deleting"
    :adding="adding"
    :loading="writes.saving('save')"
    :disabled="writes.busy.value || writes.refused.value"
    test-id="informal-loan"
    class="max-w-measure"
    data-testid="informal-loan-edit-page"
    @save="save"
  >
    <FormGrid data-testid="informal-loan-form">
      <UFormField :label="words.loanForm.name" :error="(tried && errors.name) || false">
        <UInput v-model="name" :placeholder="words.loanForm.namePlaceholder" class="w-full" data-testid="informal-loan-name" />
      </UFormField>
      <UFormField :label="words.loanForm.counterparty">
        <UInput v-model="counterparty" :placeholder="words.loanForm.counterpartyPlaceholder" class="w-full" />
      </UFormField>
      <URadioGroup v-model="direction" :items="DIRECTIONS" :legend="words.loanForm.whoOwes" :disabled="owner !== null" :aria-describedby="ownedNote" orientation="horizontal" />
      <NoteLine v-if="owner !== null" :id="ownedNoteId" tone="info" class="max-w-prose sm:col-span-2" data-testid="informal-loan-owned-by-entry">
        {{ words.loanForm.entryHoldsMovement(owner.payee) }}
        <RouterLink :to="owner.to" class="quiet-link inline-target">{{ words.loanForm.openEntry }}</RouterLink>
      </NoteLine>
      <UFormField :label="words.loanForm.opening" :error="(tried && errors.opening) || false">
        <MoneyInput v-model="opening" :placeholder="loansWords.form.amountPlaceholder" class="w-full" data-testid="informal-loan-opening" />
      </UFormField>
      <UFormField :label="words.loanForm.start" :error="(tried && errors.start) || false">
        <DayField v-model="start" class="w-full" data-testid="informal-loan-start" />
      </UFormField>
      <UFormField :label="loansWords.form.note" class="sm:col-span-2">
        <UInput v-model="note" class="w-full" />
      </UFormField>
      <USwitch v-model="planned" :label="words.loanForm.planSwitch" :description="words.loanForm.planSwitchHelp" class="sm:col-span-2" data-testid="informal-loan-planned" />
      <template v-if="planned">
        <UFormField :label="words.loanForm.planMonthly" :error="(tried && errors.monthly) || false">
          <MoneyInput v-model="planMonthly" :placeholder="loansWords.form.amountPlaceholder" class="w-full" data-testid="informal-loan-plan-monthly" />
        </UFormField>
        <UFormField :label="words.loanForm.planFrom" :error="(tried && errors.from) || false" :help="words.loanForm.planFromHelp">
          <DayField v-model="planFrom" class="w-full" data-testid="informal-loan-plan-from" />
        </UFormField>
        <UFormField :label="words.loanForm.planDay" :error="(tried && errors.day) || false" :help="words.loanForm.planDayHelp">
          <UInput v-model="planDay" inputmode="numeric" class="w-full" data-testid="informal-loan-plan-day" />
        </UFormField>
      </template>
    </FormGrid>
    <template #start>
      <UButton
        v-if="!adding && book !== null && owner === null"
        :label="words.loanForm.delete"
        icon="i-lucide-trash-2"
        color="error"
        variant="ghost"
        :loading="writes.saving('delete')"
        :disabled="writes.busy.value || writes.refused.value"
        data-testid="informal-loan-delete"
        @click="remove"
      />
    </template>
  </EditPage>
</template>
