<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import UButton from '@nuxt/ui/components/Button.vue'

import { BANK_LOAN_WRITES } from '../application/bankLoanWrites'
import { useLoansBooks } from '../../workbook/application/loansStore'
import type { LoanSubsidy } from '../../workbook/domain/bankLoan'
import type { BankLoanBook } from '../../workbook/domain/readLoanBook'
import { useRecordWrites } from '../../../../shared/storage/presentation/useRecordWrites'
import AppDialog from '../../../../shared/ui/AppDialog.vue'
import FormGrid from '../../../../shared/ui/FormGrid.vue'
import SubsidyFields from './SubsidyFields.vue'
import { subsidyTexts, typedSubsidy } from '../domain/subsidyTexts'
import type { SubsidyTexts } from '../domain/subsidyTexts'
import { words as loansWords } from '../../words'
import { useLoanWords } from './useLoanWords'
import { useTried } from '../../../../shared/ui/useTried'

/** The loan's subsidy, which the loan record holds, so adding, changing and deleting it each change the loan. */
const open = defineModel<boolean>('open', { required: true })
const loanWords = useLoanWords()

const props = defineProps<{
  book: BankLoanBook
}>()

const writes = useRecordWrites(useLoansBooks())

const texts = ref<SubsidyTexts>(subsidyTexts(null))
/** Whether the loan had no subsidy as the dialog opened, kept until it closes, since a save fills the loan while it closes. */
const adding = ref(false)
const { tried, markTried } = useTried(open)

watch(open, (opened) => {
  if (!opened) return
  adding.value = props.book.loan.subsidy === null
  texts.value = subsidyTexts(props.book.loan.subsidy)
})

const typed = computed(() => typedSubsidy(texts.value, props.book.loan.instalments).subsidy)

async function write(title: string, subsidy: LoanSubsidy | null, failedTitle: string): Promise<void> {
  const { loan } = props.book
  if (await writes.write(title, (unit) => unit.of(BANK_LOAN_WRITES).change(loan, { ...loan, subsidy }), { failedTitle, key: subsidy === null ? 'delete' : 'save' })) open.value = false
}

async function save(): Promise<void> {
  markTried()
  if (typed.value === null) return
  await write(adding.value ? loanWords.value.subsidyDialog.added : loanWords.value.subsidyDialog.saved, typed.value, loansWords.form.notSaved)
}
</script>

<template>
  <AppDialog
    v-model:open="open"
    changes
    :title="adding ? loanWords.subsidyDialog.addTitle : loanWords.subsidyDialog.changeTitle"
    :description="loanWords.subsidyDialog.description"
    :save="{ form: 'loan-subsidy', adding, loading: writes.saving('save'), disabled: writes.busy.value || writes.refused.value, testId: 'subsidy-save' }"
  >
    <FormGrid id="loan-subsidy" as="form" data-testid="subsidy-form" @submit.prevent="save">
      <SubsidyFields v-model="texts" :tried="tried" :loan-instalments="book.loan.instalments" />
    </FormGrid>
    <template #start>
      <UButton
        v-if="!adding"
        :label="loanWords.subsidyDialog.delete"
        icon="i-lucide-trash-2"
        color="error"
        variant="ghost"
        :loading="writes.saving('delete')"
        :disabled="writes.busy.value || writes.refused.value"
        data-testid="subsidy-delete"
        @click="write(loanWords.subsidyDialog.deleted, null, loansWords.form.notDeleted)"
      />
    </template>
    <template #end>
      <UButton :label="loansWords.form.cancel" color="neutral" variant="ghost" @click="open = false" />
    </template>
  </AppDialog>
</template>
