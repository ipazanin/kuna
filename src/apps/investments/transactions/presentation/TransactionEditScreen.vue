<script setup lang="ts">
import { computed, nextTick, provide, ref, useTemplateRef, watch } from 'vue'
import { onBeforeRouteLeave, useRoute } from 'vue-router'
import type { RouteLocationNormalized } from 'vue-router'
import UButton from '@nuxt/ui/components/Button.vue'

import { transactionRecords } from '../domain/listedTransactions'
import { TRANSACTIONS_ROUTE } from '../domain/transactionLinks'
import { addsForTransaction, holdTransaction, NEW_RECORD_PAGES, takeTransaction } from './heldTransaction'
import TransactionFields from './TransactionFields.vue'
import { transactionName } from './transactionLine'
import type { TransactionFormStart } from './useTransactionForm'
import { useTransactionForm } from './useTransactionForm'
import { newTransactionOf, transactionLink, transactionNamed, TRANSACTION_EDIT_ROUTE } from './transactionPages'
import { words } from './words'
import { ACCOUNT_NEW_ROUTE, newAccountLink } from '../../accounts/presentation/accountLinks'
import { HOLDING_NEW_ROUTE, newHoldingLink } from '../../holdings/presentation/holdingLinks'
import { importBooking } from '../../imports/presentation/waitingImport'
import { words as importWords } from '../../imports/presentation/words'
import { useInvestmentsBooks } from '../../workbook/application/investmentsStore'
import EditPage from '../../../../shared/ui/EditPage.vue'
import { detailsStateOf, useHeldRecord } from '../../../../shared/ui/detailsPage'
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

const book = computed(() => state.workbook?.book ?? null)
const form = useTransactionForm(() => book.value)
const { writes } = form
const { tried, markTried } = useTried()

const adding = computed(() => route.path !== TRANSACTION_EDIT_ROUTE)
const deleting = ref(false)
const { record: editing } = useHeldRecord(
  () => (adding.value || book.value === null ? null : transactionNamed(transactionRecords(book.value), route.query)),
  () => deleting.value,
)
const pageState = computed(() => detailsStateOf(state, adding.value || editing.value !== null))
const newStart = computed(() => newTransactionOf(route.query))
const alreadyHeld = computed(() => adding.value && newStart.value.alreadyHeld)
/** The import that waits while this page books a row it asks about, or null. A reload drops the import, and the page then adds a plain record. */
const importing = computed(() => (adding.value ? importBooking(newStart.value.booking) : null))

const back = computed(() => {
  if (importing.value !== null) return { to: importing.value.page, label: importWords.backToImport }
  return adding.value || editing.value === null ? { to: TRANSACTIONS_ROUTE, label: words.allTransactions } : { to: transactionLink(editing.value), label: transactionName(editing.value) }
})
const missing = { title: words.page.title, line: words.page.missing, icon: 'i-lucide-arrow-left-right' }
const title = computed(() => {
  if (importing.value !== null) return words.dialog.bookTitle
  return alreadyHeld.value ? words.dialog.alreadyHeldTitle : adding.value ? words.dialog.addTitle : words.dialog.changeTitle
})
const description = computed(() => {
  if (importing.value !== null) return words.dialog.bookNote
  if (alreadyHeld.value) return words.dialog.alreadyHeld
  return adding.value || editing.value === null ? words.dialog.description : transactionName(editing.value)
})

provide(NEW_RECORD_PAGES, { holding: (field) => newHoldingLink({ pick: field }), account: (field) => newAccountLink(field) })

const openedKey = ref('')

function howItStarts(): TransactionFormStart {
  if (!adding.value) return { editing: editing.value }
  const booked = importing.value?.booking
  if (booked !== undefined) return { editing: null, start: { happened: booked.start.happened, texts: booked.start.texts }, importKey: booked.importKey }
  const { happened, instrument } = newStart.value
  return { editing: null, start: { happened: happened ?? 'buy', instrument }, alreadyHeld: alreadyHeld.value }
}

// The fields start from the record, or from what the query asks of a new one, once the books are read, unless the person comes back
// from adding a holding or an account for them. The opened fields are read after the form's own watchers settle, such as an income
// taking its holding's currency.
watch(
  [() => book.value !== null, () => editing.value?.record.id, () => route.fullPath],
  ([read]) => {
    if (!read || deleting.value) return
    const kept = takeTransaction(route.fullPath)
    if (kept !== null) {
      form.restore(kept, howItStarts())
      openedKey.value = kept.opened
      return
    }
    form.start(howItStarts())
    void nextTick(() => {
      openedKey.value = form.fieldsKey.value
    })
  },
  { immediate: true },
)
const changed = computed(() => openedKey.value !== '' && form.fieldsKey.value !== openedKey.value)

const ADD_PAGES = [HOLDING_NEW_ROUTE, ACCOUNT_NEW_ROUTE]
const keepsTyped = (to: RouteLocationNormalized): boolean => addsForTransaction(to, ADD_PAGES)

onBeforeRouteLeave((to) => {
  if (keepsTyped(to)) holdTransaction(form.held(route.fullPath, openedKey.value))
})

async function save(): Promise<void> {
  markTried()
  const written = await form.save()
  if (written !== null) page.value?.leave(importing.value?.page ?? transactionLink(written))
}

async function remove(): Promise<void> {
  deleting.value = true
  if (await form.remove()) page.value?.leaveTo(TRANSACTIONS_ROUTE)
  else deleting.value = false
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
    :changed="changed && !deleting"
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
    <TransactionFields v-if="book !== null" :form="form" :book="book" :tried="tried" />
    <template #start>
      <UButton
        v-if="!adding && editing !== null"
        :label="words.dialog.delete"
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
