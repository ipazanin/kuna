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
import { detailsStateOf, useHeldRecord } from '../../../../shared/ui/detailsPage'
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

const adding = computed(() => route.path !== BANK_LOAN_EDIT_ROUTE)
const deleting = ref(false)
const { record: book } = useHeldRecord(
  () => (adding.value || state.workbook === null ? null : bankLoanNamed(state.workbook, route.query.loan)),
  () => deleting.value,
)
const pageState = computed(() => detailsStateOf(state, adding.value || book.value !== null))
const back = computed(() => (adding.value || book.value === null ? { to: LOANS_OVERVIEW_ROUTE, label: words.allLoans } : { to: bankLoanLink(book.value.loan), label: book.value.loan.name }))
const missing = { title: words.bankLoan, line: words.missing, icon: 'i-lucide-landmark' }
const focus = computed(() => (!adding.value && route.query.field === LOAN_SHARE_FIELD ? SHARE_FIELD_ID : undefined))

const name = ref('')
const terms = ref<LoanTermsTexts>(loanTermsTexts(null))
const loanWords = provideLoanWords(() => terms.value.repayment)
const note = ref('')
const share = ref('')
const rate = ref<RateTexts>({ rate: '', rateType: 'fixed', note: '' })
const subsidised = ref(false)
const subsidy = ref<SubsidyTexts>(subsidyTexts(null))
const { tried, markTried } = useTried()
const moreOpen = ref(false)

const typedFields = computed(() => JSON.stringify([name.value, terms.value, note.value, share.value, rate.value, subsidised.value, subsidy.value]))
const startFields = ref('')

watch(
  () => book.value?.loan.id,
  () => {
    const loan = book.value?.loan ?? null
    name.value = loan?.name ?? ''
    terms.value = loanTermsTexts(loan)
    note.value = loan?.note ?? ''
    share.value = partShown(loan?.share)
    rate.value = { rate: '', rateType: 'fixed', note: '' }
    subsidised.value = false
    subsidy.value = subsidyTexts(null)
    moreOpen.value = loan !== null
    startFields.value = typedFields.value
  },
  { immediate: true },
)
const changed = computed(() => typedFields.value !== startFields.value)

const typed = computed(() => typedLoanTerms(terms.value))
const part = computed(() => (share.value.trim() === '' ? null : typedPart(share.value)))

const errors = computed(() => ({
  name: name.value.trim() === '' ? loanWords.value.loanDialog.nameError : null,
  ...loanTermsErrors(typed.value.faults),
  rate: adding.value ? rateError(rate.value) : null,
  share: share.value.trim() !== '' && part.value === null ? loansWords.form.aPart : null,
  subsidy: adding.value && subsidised.value && typedSubsidy(subsidy.value, typed.value.instalments).subsidy === null ? loanWords.value.loanDialog.subsidyError : null,
}))

const moreWrong = computed(() => tried.value && (errors.value.interim !== null || errors.value.subsidy !== null || errors.value.share !== null))

const valid = computed(() => Object.values(errors.value).every((error) => error === null))

/** The loan as the fields give it, or null while a field is wrong. */
function typedTerms(): Omit<BankLoan, 'id'> | null {
  const fields = typed.value.terms
  if (!valid.value || fields === null) return null
  return {
    ...fields,
    name: name.value,
    subsidy: book.value === null ? (subsidised.value ? typedSubsidy(subsidy.value, fields.instalments).subsidy : null) : book.value.loan.subsidy,
    ...(part.value === null || isWhole(part.value) ? {} : { share: part.value }),
    note: note.value,
  }
}

async function save(): Promise<void> {
  markTried()
  if (moreWrong.value) moreOpen.value = true
  const terms = typedTerms()
  if (terms === null) return
  const editing = book.value
  if (editing === null) {
    const yearly = typedRate(rate.value.rate)
    if (yearly === null) return
    const loan = newBankLoan(terms)
    const period = newRatePeriod({ loan: loan.id, from: loan.firstInstalment, rate: yearly, rateType: rate.value.rateType, note: rate.value.note })
    const added = await writes.write(
      loanWords.value.loanDialog.added,
      (unit) => {
        unit.of(BANK_LOAN_WRITES).add(loan)
        unit.of(RATE_PERIOD_WRITES).add(period)
      },
      { description: loanWords.value.loanDialog.addedNote, failedTitle: loansWords.form.notAdded },
    )
    if (added) page.value?.leaveTo(bankLoanLink(loan))
    return
  }
  const after: BankLoan = { ...newBankLoan(terms), id: editing.loan.id }
  const firstPeriod = editing.ratePeriods.find((period) => period.from === editing.loan.firstInstalment) ?? null
  const saved = await writes.write(
    loanWords.value.loanDialog.saved,
    (unit) => {
      unit.of(BANK_LOAN_WRITES).change(editing.loan, after)
      if (firstPeriod !== null && after.firstInstalment !== editing.loan.firstInstalment) unit.of(RATE_PERIOD_WRITES).change(firstPeriod, { ...firstPeriod, from: after.firstInstalment })
    },
    { failedTitle: loansWords.form.notSaved },
  )
  if (saved) page.value?.leave(bankLoanLink(editing.loan))
}

async function remove(): Promise<void> {
  const shown = book.value
  const records = state.records
  if (shown === null || records === null) return
  deleting.value = true
  if (await writes.write(loanWords.value.loanDialog.deleted, (unit) => removeBankLoan(unit, records, shown.loan), { key: 'delete', failedTitle: loansWords.form.notDeleted }))
    page.value?.leaveTo(LOANS_OVERVIEW_ROUTE)
  else deleting.value = false
}
</script>

<template>
  <EditPage
    ref="page"
    :back="back"
    :state="pageState"
    :title="adding ? loanWords.loanDialog.addTitle : loanWords.loanDialog.editTitle"
    :description="adding ? loanWords.loanDialog.addDescription : (book?.loan.name ?? '')"
    :missing="missing"
    form-id="bank-loan"
    :changed="changed && !deleting"
    :save-label="adding ? loanWords.loanDialog.add : loanWords.loanDialog.save"
    :save-icon="adding ? 'i-lucide-plus' : 'i-lucide-save'"
    :loading="writes.saving('save')"
    :disabled="writes.busy.value || writes.refused.value"
    test-id="bank-loan"
    :focus="focus"
    class="max-w-measure"
    data-testid="bank-loan-edit-page"
    @save="save"
  >
    <FormGrid data-testid="bank-loan-form">
      <p v-if="!adding" class="type-caption sm:col-span-2">{{ loanWords.loanDialog.changeDescription }}</p>
      <UFormField :label="loanWords.loanDialog.name" :error="(tried && errors.name) || false">
        <UInput v-model="name" :placeholder="loanWords.loanDialog.namePlaceholder" class="w-full" data-testid="bank-loan-name" />
      </UFormField>
      <LoanTermsFields v-model="terms" :tried="tried" />
      <template v-if="adding">
        <p class="type-card-title sm:col-span-2">{{ loanWords.loanDialog.firstRate }}</p>
        <RateFields v-model="rate" :tried="tried" />
      </template>
      <FoldBlock
        v-model:open="moreOpen"
        :title="loanWords.loanDialog.more"
        :caption="moreWrong ? loanWords.loanDialog.moreWrong : adding ? loanWords.loanDialog.moreHelp : loanWords.loanDialog.moreHelpChange"
        :warning="moreWrong"
        toggle-test-id="bank-loan-more-toggle"
        class="sm:col-span-2"
        data-testid="bank-loan-more"
      >
        <FormGrid>
          <LoanMoreTermsFields v-model="terms" :tried="tried" />
          <template v-if="adding">
            <UFormField :label="loanWords.loanDialog.rateNote" :help="loanWords.rateFields.noteHelp" class="sm:col-span-2">
              <UInput v-model="rate.note" class="w-full" />
            </UFormField>
            <USwitch v-model="subsidised" :label="loanWords.loanDialog.subsidised" :description="loanWords.loanDialog.subsidisedHelp" class="sm:col-span-2" data-testid="bank-loan-subsidised" />
            <SubsidyFields v-if="subsidised" v-model="subsidy" :tried="tried" :loan-instalments="typed.instalments" />
          </template>
          <UFormField :id="SHARE_FIELD_ID" :label="loanWords.loanDialog.share" :help="loanWords.loanDialog.shareHelp" :error="(tried && errors.share) || false">
            <UInput v-model="share" inputmode="decimal" placeholder="100" class="w-full" data-testid="bank-loan-share" />
          </UFormField>
          <UFormField :label="loansWords.form.note" class="sm:col-span-2">
            <UInput v-model="note" class="w-full" />
          </UFormField>
        </FormGrid>
      </FoldBlock>
    </FormGrid>
    <template #start>
      <UButton
        v-if="!adding && book !== null"
        :label="loanWords.loanDialog.delete"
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
