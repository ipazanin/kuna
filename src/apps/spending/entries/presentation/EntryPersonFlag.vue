<script setup lang="ts">
import { computed } from 'vue'
import UButton from '@nuxt/ui/components/Button.vue'

import { words } from './words'
import { setPayeeParty } from '../../payees/application/payeeWrites'
import { isPerson, payeeDirectory } from '../../payees/domain/payeeDirectory'
import { useSpendingBooks } from '../../workbook/application/spendingStore'
import type { Transaction } from '../../workbook/domain/transaction'
import { words as spendingWords } from '../../words'
import { useRecordWrites } from '../../../../shared/storage/presentation/useRecordWrites'

/** Treats the saved entry's payee as a person, or as a shop or company again, in a write of its own with Undo. */
const props = defineProps<{ entry: Transaction }>()

const store = useSpendingBooks()
const writes = useRecordWrites(store)

/** The payee as the file holds it, which the person flag names. */
const savedPayee = computed(() => props.entry.payee.trim())
const savedIban = computed(() => props.entry.counterpartyIban)
const payeeIsPerson = computed(() => {
  const book = store.state.workbook
  return book !== null && savedPayee.value !== '' && isPerson(payeeDirectory(book.payees, book.readings.settings.facts), savedPayee.value, savedIban.value)
})

async function treatPayee(): Promise<void> {
  const records = store.state.records
  const payeeName = savedPayee.value
  const iban = savedIban.value
  if (records === null || payeeName === '') return
  const asPerson = !payeeIsPerson.value
  await writes.write(asPerson ? words.dialog.treatedAsPerson : words.dialog.treatedAsCompany, (unit) => setPayeeParty(unit, records, payeeName, asPerson ? 'person' : null, iban), {
    key: 'person-payee',
    description: payeeName,
    failedTitle: spendingWords.form.notSaved,
  })
}
</script>

<template>
  <div v-if="savedPayee !== ''" class="flex flex-col items-start gap-1 sm:col-span-2" data-testid="spending-entry-person">
    <UButton
      :label="payeeIsPerson ? words.dialog.asCompany : words.dialog.asPerson"
      :icon="payeeIsPerson ? 'i-lucide-store' : 'i-lucide-user-round'"
      color="neutral"
      variant="outline"
      :loading="writes.saving('person-payee')"
      :disabled="writes.busy.value || writes.refused.value"
      data-testid="spending-entry-treat-payee"
      @click="treatPayee"
    />
    <p class="type-caption">{{ words.dialog.asPersonHelp }}</p>
  </div>
</template>
