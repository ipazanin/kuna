<script setup lang="ts">
import { computed, watch } from 'vue'
import UButton from '@nuxt/ui/components/Button.vue'

import type { AskedRowStart } from '../../mail/domain/askedRowStart'
import TransactionFields from '../../transactions/presentation/TransactionFields.vue'
import { useTransactionForm } from '../../transactions/presentation/useTransactionForm'
import { words } from '../../transactions/presentation/words'
import type { InvestmentBook } from '../../workbook/domain/investmentBook'
import AppDialog from '../../../../shared/ui/AppDialog.vue'
import { useTried } from '../../../../shared/ui/useTried'

/**
 * Books a row of IBKR's report that the import asks about as a new record, from the row's own fields, without leaving the import.
 * The record keeps the row's key, so saving answers its question, and Undo brings the question back.
 */
const open = defineModel<boolean>('open', { required: true })

const props = defineProps<{
  book: InvestmentBook
  start: AskedRowStart
  booking: { readonly importKey: string; readonly row: string }
}>()

const form = useTransactionForm(() => props.book)
const { writes } = form
const { tried, markTried } = useTried(open)
const book = computed(() => props.book)

watch(
  open,
  (opened) => {
    if (opened) form.start({ editing: null, start: { happened: props.start.happened, texts: props.start.texts }, importKey: props.booking.importKey })
  },
  { immediate: true },
)

async function save(): Promise<void> {
  markTried()
  if ((await form.save()) !== null) open.value = false
}
</script>

<template>
  <AppDialog v-model:open="open" changes :title="words.dialog.bookTitle" :description="words.dialog.bookNote" width="2xl">
    <p class="mb-5 break-words type-caption identifier" data-testid="transaction-booked-row">{{ booking.row }}</p>
    <form id="transaction-booking" @submit.prevent="save">
      <TransactionFields :form="form" :book="book" :tried="tried" />
    </form>
    <template #end>
      <UButton :label="words.dialog.cancel" color="neutral" variant="ghost" @click="open = false" />
      <UButton
        type="submit"
        form="transaction-booking"
        :label="words.dialog.addButtons[form.texts.happened]"
        icon="i-lucide-plus"
        :loading="writes.saving('save')"
        :disabled="writes.busy.value || writes.refused.value"
        data-testid="transaction-save"
      />
    </template>
  </AppDialog>
</template>
