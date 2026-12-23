<script setup lang="ts">
import { computed, useId, useTemplateRef, watch } from 'vue'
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
import { INFORMAL_LOAN_RECORDS } from '../../workbook/domain/loanKinds'
import { civilDate, dayOfMonth, parseCivilDate } from '../../../../shared/calendar/civilDate'
import { plainAmount } from '../../../../shared/money/money'
import { typedAmount } from '../../../../shared/money/typedAmount'
import { typedCount } from '../../../../shared/text/typedCount'
import { keyOfRecordId } from '../../../../shared/storage/domain/recordId'
import { useRecordWrites } from '../../../../shared/storage/presentation/useRecordWrites'
import DayField from '../../../../shared/ui/DayField.vue'
import EditPage from '../../../../shared/ui/EditPage.vue'
import FormGrid from '../../../../shared/ui/FormGrid.vue'
import { pickedFor, pickForHeldPage, useHeldPage } from '../../../../shared/ui/heldPage'
import MoneyInput from '../../../../shared/ui/MoneyInput.vue'
import NoteLine from '../../../../shared/ui/NoteLine.vue'
import { useEditPageForm } from '../../../../shared/ui/useEditPageForm'
import { words as loansWords } from '../../words'
import { words } from './words'
import { useTried } from '../../../../shared/ui/useTried'

/**
 * Adds money owed between people, with no interest, or edits the loan `?loan=` names: who owes whom, from when, how much at the start,
 * and what the borrower means to repay each month. A loan holding a movement someone else paid for you keeps who owes, and is deleted only once that entry in Spending is.
 * Added for a field of another app's page, such as an entry's Paid by, Save goes back to that page with the loan picked.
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

interface InformalLoanForm {
  name: string
  counterparty: string
  direction: InformalLoan['direction']
  opening: string
  start: string
  note: string
  planned: boolean
  planMonthly: string
  planFrom: string
  planDay: string
}

function formOf(loan: InformalLoan | null): InformalLoanForm {
  const expected = loan?.expected ?? null
  return {
    name: loan?.name ?? '',
    counterparty: loan?.counterparty ?? '',
    direction: loan?.direction ?? 'you-owe',
    opening: loan === null ? '' : plainAmount(loan.openingBalance),
    start: loan?.start ?? '',
    note: loan?.note ?? '',
    planned: expected !== null,
    planMonthly: expected === null ? '' : plainAmount(expected.monthly),
    planFrom: expected?.from ?? '',
    planDay: expected === null ? '' : String(expected.day),
  }
}

const adding = computed(() => route.path !== INFORMAL_LOAN_EDIT_ROUTE)
const heldPage = useHeldPage()
/** The page of another app held while this one adds a loan for its field, which Save picks the loan into and Save, Cancel and Back return to. */
const heldFor = computed(() => {
  const field = adding.value ? pickedFor(route.query) : null
  return field === null || heldPage === null ? null : { ...heldPage, field }
})
const {
  record: book,
  form,
  leaving,
  changed,
  pageState,
} = useEditPageForm({
  books: state,
  address: [adding, () => route.query.loan],
  adding: () => adding.value,
  named: () => (adding.value || state.workbook === null ? null : informalLoanNamed(state.workbook, route.query.loan)),
  // A loan added for an entry waiting in Spending starts at nothing owed, since the entry adds its own amount as a movement.
  fill: (shown) => (heldFor.value === null ? formOf(shown?.loan ?? null) : { ...formOf(null), opening: '0' }),
})
const owner = computed(() => (book.value === null ? null : owningEntryAmong(movementEntries(), book.value.movements)))
const ownedNoteId = useId()
const ownedNote = computed(() => (owner.value === null ? undefined : ownedNoteId))
const back = computed(() => {
  if (heldFor.value !== null) return { to: heldFor.value.page, label: heldFor.value.label }
  return adding.value || book.value === null ? { to: LOANS_OVERVIEW_ROUTE, label: words.allLoans } : { to: informalLoanLink(book.value.loan), label: book.value.loan.name }
})
const missing = { title: words.informalLoan, line: words.missing, icon: 'i-lucide-handshake' }

/** The form as typed, or a new loan's before the page has filled it. */
const typed = computed(() => form.value ?? formOf(null))
const { tried, markTried } = useTried()

watch(
  () => form.value?.planFrom,
  (from) => {
    const day = parseCivilDate(from ?? '')
    if (day !== null && form.value !== null && form.value.planDay === '') form.value.planDay = String(dayOfMonth(day))
  },
)

const openingBalance = computed(() => typedAmount(typed.value.opening))
const startDay = computed(() => parseCivilDate(typed.value.start))

const plan = computed(() => {
  const { expected, faults } = checkedExpectedPlan(typedAmount(typed.value.planMonthly), parseCivilDate(typed.value.planFrom), typedCount(typed.value.planDay), startDay.value)
  const errors = {
    monthly: faults.monthly ? loansWords.form.anAmount : null,
    from: faults.from ? words.loanForm.planFromError : null,
    day: faults.day ? words.loanForm.planDayError : null,
  }
  return { expected, errors }
})

const errors = computed(() => ({
  name: typed.value.name.trim() === '' ? words.loanForm.nameError : null,
  opening: openingBalance.value === null ? words.loanForm.openingError : null,
  start: startDay.value === null ? loansWords.form.aDate(civilDate(2025, 3, 1)) : null,
  ...(typed.value.planned ? plan.value.errors : {}),
}))

async function save(): Promise<void> {
  markTried()
  const day = startDay.value
  if (Object.values(errors.value).some((error) => error !== null) || day === null || openingBalance.value === null) return
  const fields = typed.value
  const loan = newInformalLoan({
    name: fields.name,
    counterparty: fields.counterparty,
    direction: fields.direction,
    openingBalance: openingBalance.value,
    start: day,
    note: fields.note,
    expected: fields.planned ? plan.value.expected : null,
  })
  const editing = book.value
  if (editing === null) {
    if (!(await writes.write(words.loanForm.added, (unit) => unit.of(INFORMAL_LOAN_WRITES).add(loan), { failedTitle: loansWords.form.notAdded }))) return
    leaving.value = true
    const held = heldFor.value
    if (held === null) page.value?.leaveTo(informalLoanLink(loan))
    else {
      pickForHeldPage(held.field, keyOfRecordId(INFORMAL_LOAN_RECORDS, loan.id))
      page.value?.leave(held.page)
    }
    return
  }
  if (!(await writes.write(words.loanForm.saved, (unit) => unit.of(INFORMAL_LOAN_WRITES).change(editing.loan, { ...loan, id: editing.loan.id }), { failedTitle: loansWords.form.notSaved }))) return
  leaving.value = true
  page.value?.leave(informalLoanLink(editing.loan))
}

async function remove(): Promise<void> {
  const shown = book.value
  const records = state.records
  if (shown === null || records === null) return
  leaving.value = true
  if (await writes.write(words.loanForm.deleted, (unit) => removeInformalLoan(unit, records, shown.loan), { key: 'delete', failedTitle: loansWords.form.notDeleted }))
    page.value?.leaveTo(LOANS_OVERVIEW_ROUTE)
  else leaving.value = false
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
    :changed="changed"
    :adding="adding"
    :loading="writes.saving('save')"
    :disabled="writes.busy.value || writes.refused.value"
    test-id="informal-loan"
    class="max-w-measure"
    data-testid="informal-loan-edit-page"
    @save="save"
  >
    <FormGrid v-if="form !== null" data-testid="informal-loan-form">
      <UFormField :label="words.loanForm.name" :error="(tried && errors.name) || false">
        <UInput v-model="form.name" :placeholder="words.loanForm.namePlaceholder" class="w-full" data-testid="informal-loan-name" />
      </UFormField>
      <UFormField :label="words.loanForm.counterparty">
        <UInput v-model="form.counterparty" :placeholder="words.loanForm.counterpartyPlaceholder" class="w-full" data-testid="informal-loan-counterparty" />
      </UFormField>
      <URadioGroup v-model="form.direction" :items="DIRECTIONS" :legend="words.loanForm.whoOwes" :disabled="owner !== null" :aria-describedby="ownedNote" orientation="horizontal" />
      <NoteLine v-if="owner !== null" :id="ownedNoteId" tone="info" class="max-w-prose sm:col-span-2" data-testid="informal-loan-owned-by-entry">
        {{ words.loanForm.entryHoldsMovement(owner.payee) }}
        <RouterLink :to="owner.to" class="quiet-link inline-target">{{ words.loanForm.openEntry }}</RouterLink>
      </NoteLine>
      <UFormField :label="words.loanForm.opening" :help="heldFor === null ? '' : words.loanForm.entryAddsMovement" :error="(tried && errors.opening) || false">
        <MoneyInput v-model="form.opening" :placeholder="loansWords.form.amountPlaceholder" class="w-full" data-testid="informal-loan-opening" />
      </UFormField>
      <UFormField :label="words.loanForm.start" :error="(tried && errors.start) || false">
        <DayField v-model="form.start" class="w-full" data-testid="informal-loan-start" />
      </UFormField>
      <UFormField :label="loansWords.form.note" class="sm:col-span-2">
        <UInput v-model="form.note" class="w-full" />
      </UFormField>
      <USwitch v-model="form.planned" :label="words.loanForm.planSwitch" :description="words.loanForm.planSwitchHelp" class="sm:col-span-2" data-testid="informal-loan-planned" />
      <template v-if="form.planned">
        <UFormField :label="words.loanForm.planMonthly" :error="(tried && errors.monthly) || false">
          <MoneyInput v-model="form.planMonthly" :placeholder="loansWords.form.amountPlaceholder" class="w-full" data-testid="informal-loan-plan-monthly" />
        </UFormField>
        <UFormField :label="words.loanForm.planFrom" :error="(tried && errors.from) || false" :help="words.loanForm.planFromHelp">
          <DayField v-model="form.planFrom" class="w-full" data-testid="informal-loan-plan-from" />
        </UFormField>
        <UFormField :label="words.loanForm.planDay" :error="(tried && errors.day) || false" :help="words.loanForm.planDayHelp">
          <UInput v-model="form.planDay" inputmode="numeric" class="w-full" data-testid="informal-loan-plan-day" />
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
