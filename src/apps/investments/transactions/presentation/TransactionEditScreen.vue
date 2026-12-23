<script setup lang="ts">
import { computed, provide, useTemplateRef } from 'vue'
import { onBeforeRouteLeave, useRoute } from 'vue-router'
import type { RouteLocationNormalized } from 'vue-router'
import UButton from '@nuxt/ui/components/Button.vue'

import { transactionRecords } from '../domain/listedTransactions'
import type { TransactionRecord } from '../domain/listedTransactions'
import { TRANSACTIONS_ROUTE } from '../domain/transactionLinks'
import { NEW_RECORD_PAGES, PICKED_FIELDS, pickedIntoTransaction } from './newRecordPages'
import TransactionFields from './TransactionFields.vue'
import { transactionName } from './transactionLine'
import { comparedTransactionFields, transactionFieldsOf, withEcbRate } from './transactionFormFields'
import type { TransactionFormFields, TransactionFormStart } from './transactionFormFields'
import { useTransactionForm } from './useTransactionForm'
import { newTransactionOf, transactionLink, transactionNamed, TRANSACTION_EDIT_ROUTE } from './transactionPages'
import { words } from './words'
import { ACCOUNT_NEW_ROUTE, newAccountLink } from '../../accounts/presentation/accountLinks'
import { HOLDING_NEW_ROUTE, newHoldingLink } from '../../holdings/presentation/holdingLinks'
import { usePortfolio } from '../../holdings/presentation/usePortfolio'
import { importBooking } from '../../imports/presentation/waitingImport'
import { words as importWords } from '../../imports/presentation/words'
import { useInvestmentsBooks } from '../../workbook/application/investmentsStore'
import EditPage from '../../../../shared/ui/EditPage.vue'
import { addsForField, holdPage, takeHeldPage } from '../../../../shared/ui/heldPage'
import { useEditPageForm } from '../../../../shared/ui/useEditPageForm'
import { useTried } from '../../../../shared/ui/useTried'

/**
 * Adds a record of what happened, or edits the one the query names: the kind first, then the fields it takes, with the rate at the
 * ECB's for the day and, for a trade, what it does to the account. New holding and New account open their own add pages, which pick
 * the new record here on the way back with nothing typed lost. Book on a row an import asks about opens this page with the row's
 * fields filled in, and Save or Cancel goes back to the import, whose question the saved record answers. Save and Delete each
 * write once with Undo.
 */
const store = useInvestmentsBooks()
const { state } = store
const route = useRoute()
const page = useTemplateRef('page')

const { sources } = usePortfolio()
const rates = computed(() => sources.value?.rates ?? null)
const { tried, markTried } = useTried()

const book = computed(() => state.workbook?.book ?? null)
const adding = computed(() => route.path !== TRANSACTION_EDIT_ROUTE)
const newStart = computed(() => newTransactionOf(route.query))
const alreadyHeld = computed(() => adding.value && newStart.value.alreadyHeld)
/** The import that waits while this page books a row it asks about, or null. A reload drops the import, and the page then adds a plain record. */
const importing = computed(() => (adding.value ? importBooking(newStart.value.booking) : null))

function startOf(editing: TransactionRecord | null): TransactionFormStart {
  if (!adding.value) return { editing }
  const booked = importing.value?.booking
  if (booked !== undefined) return { editing: null, start: { happened: booked.start.happened, texts: booked.start.texts }, importKey: booked.importKey }
  const { happened, instrument } = newStart.value
  return { editing: null, start: { happened: happened ?? 'buy', instrument }, alreadyHeld: alreadyHeld.value }
}

// The fields start from the record, or from what the query asks of a new one, unless the person comes back from adding a holding
// or an account for them.
const {
  record: editing,
  form: fields,
  opened,
  leaving,
  changed,
  pageState,
} = useEditPageForm({
  books: state,
  address: [() => route.fullPath],
  adding: () => adding.value,
  named: () => (adding.value || book.value === null ? null : transactionNamed(transactionRecords(book.value), route.query)),
  fill: (shown) => transactionFieldsOf(startOf(shown), state.workbook!.book, rates.value),
  compared: comparedTransactionFields,
  kept: () => {
    const held = takeHeldPage<TransactionFormFields>(route.fullPath)
    return held === null || book.value === null ? null : { form: withEcbRate(held.form, book.value, rates.value), opened: held.opened }
  },
})
const form = useTransactionForm(
  () => book.value,
  fields,
  () => startOf(editing.value),
)
const { writes } = form

const back = computed(() => {
  if (importing.value !== null) return { to: importing.value.page, label: importWords.backToImport }
  return adding.value || editing.value === null ? { to: TRANSACTIONS_ROUTE, label: words.allTransactions } : { to: transactionLink(editing.value), label: transactionName(editing.value) }
})
const missing = { title: words.page.title, line: words.page.missing, icon: 'i-lucide-arrow-left-right' }
const title = computed(() => {
  if (importing.value !== null) return words.form.bookTitle
  return alreadyHeld.value ? words.form.alreadyHeldTitle : adding.value ? words.form.addTitle : words.form.editTitle
})
const description = computed(() => {
  if (importing.value !== null) return words.form.bookNote
  if (alreadyHeld.value) return words.form.alreadyHeld
  return adding.value || editing.value === null ? words.form.description : transactionName(editing.value)
})

provide(NEW_RECORD_PAGES, { holding: (field) => newHoldingLink({ pick: field }), account: (field) => newAccountLink(field) })

const ADD_PAGES = [HOLDING_NEW_ROUTE, ACCOUNT_NEW_ROUTE]
const keepsTyped = (to: RouteLocationNormalized): boolean => addsForField(to, ADD_PAGES, PICKED_FIELDS)

onBeforeRouteLeave((to) => {
  if (keepsTyped(to) && fields.value !== null && opened.value !== null)
    holdPage({
      page: route.fullPath,
      label: words.page.backToTransaction,
      form: { ...fields.value, texts: { ...fields.value.texts } },
      opened: opened.value,
      fields: PICKED_FIELDS,
      picked: pickedIntoTransaction,
    })
})

async function save(): Promise<void> {
  markTried()
  const written = await form.save()
  if (written === null) return
  leaving.value = true
  page.value?.leave(importing.value?.page ?? transactionLink(written))
}

async function remove(): Promise<void> {
  leaving.value = true
  if (await form.remove()) page.value?.leaveTo(TRANSACTIONS_ROUTE)
  else leaving.value = false
}
</script>

<template>
  <EditPage
    ref="page"
    :back="back"
    :state="pageState"
    :title="title"
    :description="description"
    :missing="missing"
    form-id="transaction"
    :changed="changed"
    :adding="adding"
    :loading="writes.saving('save')"
    :disabled="writes.busy.value || writes.refused.value"
    test-id="transaction"
    :keeps-typed="keepsTyped"
    class="max-w-measure"
    data-testid="transaction-edit-page"
    @save="save"
  >
    <p v-if="importing !== null" class="mb-5 break-words type-caption identifier" data-testid="transaction-booked-row">{{ importing.booking.row }}</p>
    <TransactionFields v-if="book !== null && fields !== null" :form="form" :book="book" :tried="tried" />
    <template #start>
      <UButton
        v-if="!adding && editing !== null"
        :label="words.form.delete"
        icon="i-lucide-trash-2"
        color="error"
        variant="ghost"
        :loading="writes.saving('delete')"
        :disabled="writes.busy.value || writes.refused.value"
        data-testid="transaction-delete"
        @click="remove"
      />
    </template>
  </EditPage>
</template>
