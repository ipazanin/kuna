<script setup lang="ts">
import { computed, ref, useTemplateRef, watch } from 'vue'
import { useRoute } from 'vue-router'
import UButton from '@nuxt/ui/components/Button.vue'
import UFormField from '@nuxt/ui/components/FormField.vue'
import UInput from '@nuxt/ui/components/Input.vue'
import USwitch from '@nuxt/ui/components/Switch.vue'

import { BANK_LOAN_WRITES, RATE_PERIOD_WRITES, newBankLoan, newRatePeriod, removeBankLoan } from '../application/bankLoanWrites'
import { loanTermsTexts, typedLoanTerms } from '../domain/loanTermsTexts'
import type { LoanTermsTexts } from '../domain/loanTermsTexts'
import { subsidyTexts, typedSubsidy } from '../domain/subsidyTexts'
import type { SubsidyTexts } from '../domain/subsidyTexts'
import { typedRate } from '../domain/yearlyRate'
import { BANK_LOAN_EDIT_ROUTE, bankLoanLink, bankLoanNamed, LOAN_SHARE_FIELD, LOANS_OVERVIEW_ROUTE } from '../../overview/presentation/loanLinks'
import { useLoansBooks } from '../../workbook/application/loansStore'
import type { BankLoan } from '../../workbook/domain/bankLoan'
import { isWhole, partShown, typedPart } from '../../../../shared/money/yourPart'
import { useRecordWrites } from '../../../../shared/storage/presentation/useRecordWrites'
import EditPage from '../../../../shared/ui/EditPage.vue'
import FormGrid from '../../../../shared/ui/FormGrid.vue'
import { useHeldRecord } from '../../../../shared/ui/detailsPage'
import { useEditPageForm } from '../../../../shared/ui/useEditPageForm'
import FoldBlock from './FoldBlock.vue'
import LoanMoreTermsFields from './LoanMoreTermsFields.vue'
import LoanTermsFields from './LoanTermsFields.vue'
import RateFields, { rateError } from './RateFields.vue'
import type { RateTexts } from './RateFields.vue'
import SubsidyFields from './SubsidyFields.vue'
import { words as loansWords } from '../../words'
import { provideLoanWords } from './useLoanWords'
import { loanTermsErrors, words } from './words'
import { useTried } from '../../../../shared/ui/useTried'

/**
 * Adds a bank loan with its first rate period and its subsidy in one write, or edits the terms and your part from the payout of the one
 * `?loan=` names. A changed first instalment moves the first rate period along, since a loan's rate starts there. `?field=share` opens
 * the page at your part.
 */
const store = useLoansBooks()
const { state } = store
const writes = useRecordWrites(store)
const route = useRoute()
const page = useTemplateRef('page')

const SHARE_FIELD_ID = 'bank-loan-share-field'

interface BankLoanForm {
  name: string
  terms: LoanTermsTexts
  note: string
  share: string
  rate: RateTexts
  subsidised: boolean
  subsidy: SubsidyTexts
}

function formOf(loan: BankLoan | null): BankLoanForm {
  return {
    name: loan?.name ?? '',
    terms: loanTermsTexts(loan),
    note: loan?.note ?? '',
    share: partShown(loan?.share),
    rate: { rate: '', rateType: 'fixed', note: '' },
    subsidised: false,
    subsidy: subsidyTexts(null),
  }
}

const adding = computed(() => route.path !== BANK_LOAN_EDIT_ROUTE)
const named = computed(() => (adding.value || state.workbook === null ? null : bankLoanNamed(state.workbook, route.query.loan)))
const address = [adding, () => route.query.loan]
const { form, leaving, changed, pageState } = useEditPageForm({
  books: state,
  address,
  found: () => adding.value || named.value !== null,
  fill: () => formOf(named.value?.loan ?? null),
})
/** A loan being changed opens with its other terms in view, and a new one with them folded. */
const moreOpen = ref(!adding.value)
watch(address, () => (moreOpen.value = !adding.value))
/** The loan while the page shows it, held while a save or delete leaves, so its title and Delete stay until the page is gone. */
const { record: book } = useHeldRecord(
  () => named.value,
  () => leaving.value,
)
const back = computed(() => (adding.value || book.value === null ? { to: LOANS_OVERVIEW_ROUTE, label: words.allLoans } : { to: bankLoanLink(book.value.loan), label: book.value.loan.name }))
const missing = { title: words.bankLoan, line: words.missing, icon: 'i-lucide-landmark' }
const focus = computed(() => (!adding.value && route.query.field === LOAN_SHARE_FIELD ? SHARE_FIELD_ID : undefined))

/** The form as typed, or a new loan's before the page has filled it. */
const fields = computed(() => form.value ?? formOf(null))
const loanWords = provideLoanWords(() => fields.value.terms.repayment)
const { tried, markTried } = useTried()

const typed = computed(() => typedLoanTerms(fields.value.terms))
const part = computed(() => (fields.value.share.trim() === '' ? null : typedPart(fields.value.share)))

const errors = computed(() => ({
  name: fields.value.name.trim() === '' ? loanWords.value.loanForm.nameError : null,
  ...loanTermsErrors(typed.value.faults),
  rate: adding.value ? rateError(fields.value.rate) : null,
  share: fields.value.share.trim() !== '' && part.value === null ? loansWords.form.aPart : null,
  subsidy: adding.value && fields.value.subsidised && typedSubsidy(fields.value.subsidy, typed.value.instalments).subsidy === null ? loanWords.value.loanForm.subsidyError : null,
}))

const moreWrong = computed(() => tried.value && (errors.value.interim !== null || errors.value.subsidy !== null || errors.value.share !== null))

const valid = computed(() => Object.values(errors.value).every((error) => error === null))

/** The loan as the fields give it, or null while a field is wrong. */
function typedTerms(): Omit<BankLoan, 'id'> | null {
  const terms = typed.value.terms
  if (!valid.value || terms === null) return null
  return {
    ...terms,
    name: fields.value.name,
    subsidy: book.value === null ? (fields.value.subsidised ? typedSubsidy(fields.value.subsidy, terms.instalments).subsidy : null) : book.value.loan.subsidy,
    ...(part.value === null || isWhole(part.value) ? {} : { share: part.value }),
    note: fields.value.note,
  }
}

async function save(): Promise<void> {
  markTried()
  if (moreWrong.value) moreOpen.value = true
  const terms = typedTerms()
  if (terms === null) return
  const editing = book.value
  if (editing === null) {
    const rate = fields.value.rate
    const yearly = typedRate(rate.rate)
    if (yearly === null) return
    const loan = newBankLoan(terms)
    const period = newRatePeriod({ loan: loan.id, from: loan.firstInstalment, rate: yearly, rateType: rate.rateType, note: rate.note })
    const added = await writes.write(
      loanWords.value.loanForm.added,
      (unit) => {
        unit.of(BANK_LOAN_WRITES).add(loan)
        unit.of(RATE_PERIOD_WRITES).add(period)
      },
      { description: loanWords.value.loanForm.addedNote, failedTitle: loansWords.form.notAdded },
    )
    if (!added) return
    leaving.value = true
    page.value?.leaveTo(bankLoanLink(loan))
    return
  }
  const after: BankLoan = { ...newBankLoan(terms), id: editing.loan.id }
  const firstPeriod = editing.ratePeriods.find((period) => period.from === editing.loan.firstInstalment) ?? null
  const saved = await writes.write(
    loanWords.value.loanForm.saved,
    (unit) => {
      unit.of(BANK_LOAN_WRITES).change(editing.loan, after)
      if (firstPeriod !== null && after.firstInstalment !== editing.loan.firstInstalment) unit.of(RATE_PERIOD_WRITES).change(firstPeriod, { ...firstPeriod, from: after.firstInstalment })
    },
    { failedTitle: loansWords.form.notSaved },
  )
  if (!saved) return
  leaving.value = true
  page.value?.leave(bankLoanLink(editing.loan))
}

async function remove(): Promise<void> {
  const shown = book.value
  const records = state.records
  if (shown === null || records === null) return
  leaving.value = true
  if (await writes.write(loanWords.value.loanForm.deleted, (unit) => removeBankLoan(unit, records, shown.loan), { key: 'delete', failedTitle: loansWords.form.notDeleted }))
    page.value?.leaveTo(LOANS_OVERVIEW_ROUTE)
  else leaving.value = false
}
</script>

<template>
  <EditPage
    ref="page"
    :back="back"
    :state="pageState"
    :title="adding ? loanWords.loanForm.addTitle : loanWords.loanForm.editTitle"
    :description="adding ? loanWords.loanForm.addDescription : (book?.loan.name ?? '')"
    :missing="missing"
    form-id="bank-loan"
    :changed="changed"
    :adding="adding"
    :loading="writes.saving('save')"
    :disabled="writes.busy.value || writes.refused.value"
    test-id="bank-loan"
    :focus="focus"
    class="max-w-measure"
    data-testid="bank-loan-edit-page"
    @save="save"
  >
    <FormGrid v-if="form !== null" data-testid="bank-loan-form">
      <p v-if="!adding" class="type-aside sm:col-span-2">{{ loanWords.loanForm.changeDescription }}</p>
      <UFormField :label="loanWords.loanForm.name" :error="(tried && errors.name) || false">
        <UInput v-model="form.name" :placeholder="loanWords.loanForm.namePlaceholder" class="w-full" data-testid="bank-loan-name" />
      </UFormField>
      <LoanTermsFields v-model="form.terms" :tried="tried" />
      <template v-if="adding">
        <p class="type-card-title sm:col-span-2">{{ loanWords.loanForm.firstRate }}</p>
        <RateFields v-model="form.rate" :tried="tried" />
      </template>
      <FoldBlock
        v-model:open="moreOpen"
        :title="loanWords.loanForm.more"
        :caption="moreWrong ? loanWords.loanForm.moreWrong : adding ? loanWords.loanForm.moreHelp : loanWords.loanForm.moreHelpChange"
        :warning="moreWrong"
        toggle-test-id="bank-loan-more-toggle"
        class="sm:col-span-2"
        data-testid="bank-loan-more"
      >
        <FormGrid>
          <LoanMoreTermsFields v-model="form.terms" :tried="tried" />
          <template v-if="adding">
            <UFormField :label="loanWords.loanForm.rateNote" :help="loanWords.rateFields.noteHelp" class="sm:col-span-2">
              <UInput v-model="form.rate.note" class="w-full" />
            </UFormField>
            <USwitch v-model="form.subsidised" :label="loanWords.loanForm.subsidised" :description="loanWords.loanForm.subsidisedHelp" class="sm:col-span-2" data-testid="bank-loan-subsidised" />
            <SubsidyFields v-if="form.subsidised" v-model="form.subsidy" :tried="tried" :loan-instalments="typed.instalments" />
          </template>
          <UFormField :id="SHARE_FIELD_ID" :label="loanWords.loanForm.share" :help="loanWords.loanForm.shareHelp" :error="(tried && errors.share) || false">
            <UInput v-model="form.share" inputmode="decimal" placeholder="100" class="w-full" data-testid="bank-loan-share" />
          </UFormField>
          <UFormField :label="loansWords.form.note" class="sm:col-span-2">
            <UInput v-model="form.note" class="w-full" />
          </UFormField>
        </FormGrid>
      </FoldBlock>
    </FormGrid>
    <template #start>
      <UButton
        v-if="!adding && book !== null"
        :label="loanWords.loanForm.delete"
        icon="i-lucide-trash-2"
        color="error"
        variant="ghost"
        :loading="writes.saving('delete')"
        :disabled="writes.busy.value || writes.refused.value"
        data-testid="bank-loan-delete"
        @click="remove"
      />
    </template>
  </EditPage>
</template>
