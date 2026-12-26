<script setup lang="ts">
import { computed, ref, useTemplateRef, watch } from 'vue'
import { onBeforeRouteLeave, useRoute } from 'vue-router'
import type { RouteLocationNormalized } from 'vue-router'
import UButton from '@nuxt/ui/components/Button.vue'
import UFormField from '@nuxt/ui/components/FormField.vue'
import UInput from '@nuxt/ui/components/Input.vue'

import { parseCivilDate, today } from '../../../../shared/calendar/civilDate'
import type { CivilDate } from '../../../../shared/calendar/civilDate'
import { dayLabel } from '../../../../shared/calendar/dayLabel'
import { formatMoney } from '../../../../shared/money/moneyFormat'
import { NO_RECORDS, recordWithId } from '../../../../shared/storage/domain/recordsRead'
import type { ReadRecord } from '../../../../shared/storage/domain/recordsRead'
import { textOf } from '../../../../shared/storage/domain/storedFields'
import type { StoredField, StoredFields } from '../../../../shared/storage/domain/storedFields'
import { useRecordWrites } from '../../../../shared/storage/presentation/useRecordWrites'
import DayField from '../../../../shared/ui/DayField.vue'
import EditPage from '../../../../shared/ui/EditPage.vue'
import FormGrid from '../../../../shared/ui/FormGrid.vue'
import { addsForField, holdPage, takeHeldPage } from '../../../../shared/ui/heldPage'
import { useEditPageForm } from '../../../../shared/ui/useEditPageForm'
import { useTried } from '../../../../shared/ui/useTried'
import { newInvoiceDates } from '../../invoicing/domain/invoiceDates'
import { lineProblems, linesTotal } from '../../invoicing/domain/invoiceLine'
import { registerItemOf } from '../../invoicing/domain/invoiceLines'
import { invoiceLinesOf } from '../../invoicing/domain/registerInvoice'
import ClientField from '../../invoicing/presentation/ClientField.vue'
import InvoiceLinesEditor from '../../invoicing/presentation/InvoiceLinesEditor.vue'
import { COMPANY_CLIENT_NEW_ROUTE, INVOICES_LINK, newClientLink } from '../../invoicing/presentation/invoicingLinks'
import { blankLine, draftOf, linesOf } from '../../invoicing/presentation/lineDrafts'
import type { LineDraft } from '../../invoicing/presentation/lineDrafts'
import { useBookedWorkbook } from '../../transactions/application/useBookedWorkbook'
import { useWorkbook } from '../../workbook/application/workbookStore'
import { invoiceIdOf } from '../../workbook/domain/invoicesReading'
import { inPickingOrder, placedShares } from '../../workbook/domain/rowPayments'
import { storesItems } from '../../workbook/domain/rowItems'
import { invoiceOrder, newestBookingOf } from '../../workbook/domain/workbook'
import type { Invoice } from '../../workbook/domain/workbook'
import PaymentsSelect from '../../workbook/presentation/PaymentsSelect.vue'
import { writeInvoice } from '../application/invoicePaymentWrites'
import { removeInvoice } from '../application/invoiceWrites'
import { changedInvoice } from '../domain/invoiceChange'
import { invoiceDatesProblems } from '../domain/invoiceGuards'
import { paymentChoiceKey, paymentChoices } from '../domain/invoicePayments'
import { COMPANY_INVOICE_NEW_ROUTE, invoiceIdNamed, invoiceLink, paymentNamed } from './invoiceLinks'
import { words } from './words'

/**
 * Adds an invoice made elsewhere, or edits the one `?invoice=` names: its number, client, lines, dates and the payments that pay
 * it, saved in one write with Undo. Only the cells changed are written. A `?payment=` from Place starts the form with that
 * payment ticked under Paid by, and on the add page with its client from `?client=` and one line of the payment's amount. New
 * client opens the page that adds one, which picks the new client here on the way back with nothing typed lost.
 */
const store = useWorkbook()
const { state } = store
const booked = useBookedWorkbook()
const writes = useRecordWrites(store)
const route = useRoute()
const page = useTemplateRef('page')

type Field = 'number' | 'client' | 'issued' | 'due' | 'period_from' | 'period_to'

interface InvoiceForm {
  fields: Record<Field, string>
  lines: LineDraft[]
  /** The payments ticked under Paid by, by their choice's key. */
  paidBy: string[]
}

const adding = computed(() => route.path === COMPANY_INVOICE_NEW_ROUTE)
const id = computed(() => (adding.value ? null : invoiceIdNamed(route.query.invoice)))
/** The invoice as the app read it, with its fields as stored, so a field the page cannot read still shows. */
const stored = computed(() => (id.value === null ? null : recordWithId(state.records?.invoices ?? NO_RECORDS, id.value)))

/** The payments the invoice held when the page opened, by their choice's key. */
const heldPaidBy = ref<string[]>([])
const { tried, markTried } = useTried()

const clients = computed(() => (state.workbook?.clients ?? []).map((client) => ({ slug: client.slug, name: client.name })))
const clientItems = computed(() => clients.value.map((client) => ({ label: client.name || client.slug, value: client.slug })))
const latest = computed(() => [...(state.workbook?.invoices ?? [])].sort((upper, lower) => invoiceOrder(lower, upper))[0] ?? null)
/** Where a new invoice starts: the newest booking, or the newest invoice's issue day on books with none. */
const defaultIssued = computed((): CivilDate => newestBookingOf(state.workbook?.transactions ?? []) ?? latest.value?.issued ?? today())

function blankFields(): Record<Field, string> {
  return { number: '', client: '', issued: '', due: '', period_from: '', period_to: '' }
}

function dateText(field: StoredField | undefined): string {
  return field?.date ?? textOf(field)
}

function fieldsOf(fields: StoredFields): Record<Field, string> {
  return {
    number: textOf(fields.number),
    client: textOf(fields.client).toLowerCase(),
    issued: dateText(fields.issued),
    due: dateText(fields.due),
    period_from: dateText(fields.period_from),
    period_to: dateText(fields.period_to),
  }
}

/** The client payments the invoice may take, on books with an items tab: those it holds, and those no invoice holds from its client or from an account no client names. */
function choicesFor(client: string) {
  const workbook = booked.value
  const records = state.records
  return workbook === null || records === null || records === undefined || !storesItems(records) || client === '' ? [] : paymentChoices(workbook, id.value, client)
}

/** The keys of the payments the invoice holds from the client. */
function heldKeysFor(client: string): string[] {
  return choicesFor(client)
    .filter((choice) => choice.named)
    .map((choice) => choice.key)
}

/** The form the page fills: the invoice's fields and lines, or a new one's start with the payment `?payment=` names. */
function formOfInvoice(read: ReadRecord<Invoice> | null): InvoiceForm {
  const payment = paymentNamed(route.query.payment)
  const startClient = typeof route.query.client === 'string' ? route.query.client : ''
  const client = read === null ? startClient || (clients.value.length === 1 ? clients.value[0]!.slug : '') : textOf(read.fields.client).toLowerCase()
  const placing = payment === null ? undefined : choicesFor(client).find((choice) => choice.item === payment && !choice.named)
  let fields: Record<Field, string>
  let lines: LineDraft[]
  if (read === null) {
    const dates = newInvoiceDates(defaultIssued.value)
    fields = { ...blankFields(), client, issued: defaultIssued.value, due: dates.due, period_from: dates.periodFrom, period_to: dates.periodTo }
    lines = [placing === undefined ? blankLine() : draftOf({ description: '', amount: placing.payment.amount, items: [] })]
  } else {
    fields = fieldsOf(read.fields)
    lines = invoiceLinesOf(read.record).map(draftOf)
  }
  const paidBy = [...heldKeysFor(client), ...(placing === undefined ? [] : [paymentChoiceKey(placing.item, false)])]
  return { fields, lines, paidBy }
}

const { form, opened, leaving, changed, pageState } = useEditPageForm({
  books: state,
  address: [adding, id],
  adding: () => adding.value,
  named: () => stored.value,
  fill: formOfInvoice,
  kept: () => takeHeldPage<InvoiceForm>(route.fullPath),
})

const keepsTyped = (to: RouteLocationNormalized): boolean => addsForField(to, [COMPANY_CLIENT_NEW_ROUTE], ['client'])

onBeforeRouteLeave((to) => {
  if (keepsTyped(to) && form.value !== null && opened.value !== null)
    holdPage({
      page: route.fullPath,
      label: words.page.backToInvoice,
      form: { fields: { ...form.value.fields }, lines: [...form.value.lines], paidBy: [...form.value.paidBy] },
      opened: opened.value,
      fields: ['client'],
      picked: (typed, _field, slug) => ({ ...typed, fields: { ...typed.fields, client: slug } }),
    })
})
watch(opened, (filled) => (heldPaidBy.value = filled === null ? [] : heldKeysFor(filled.fields.client)), { immediate: true })
const number = computed(() => stored.value?.record.number ?? '')
const back = computed(() =>
  adding.value || stored.value === null ? { to: INVOICES_LINK, label: words.page.allInvoices } : { to: invoiceLink(stored.value.record), label: words.page.named(number.value) },
)
const missing = { title: words.page.invoice, line: words.page.missing, description: words.page.missingHelp, icon: 'i-lucide-file-x' }

const parsedLines = computed(() => linesOf(form.value?.lines ?? []))
const total = computed(() => linesTotal(parsedLines.value.filter((line) => !Number.isNaN(line.amount))))
/** Whether the lines differ from those the page opened on. A new invoice's lines always count as typed. */
const linesChanged = computed(() => stored.value === null || JSON.stringify(form.value?.lines ?? []) !== JSON.stringify(opened.value?.lines ?? []))
/** What is wrong with the lines, checked once they are typed, so a row saved before every line needed a text still takes a new due date. */
const linesProblems = computed(() => (linesChanged.value ? lineProblems(parsedLines.value) : []))
/** The amount the save writes: the total of the lines once they are typed, or the amount the row holds. */
const parsedAmount = computed(() => {
  if (!linesChanged.value) return stored.value?.record.amount ?? null
  return linesProblems.value.length === 0 ? linesTotal(parsedLines.value) : null
})

const choices = computed(() => choicesFor(form.value?.fields.client ?? ''))
const paymentItems = computed(() =>
  inPickingOrder(choices.value).map((choice) => ({
    label: words.form.payment(dayLabel(choice.payment.date), formatMoney(choice.amount), choice.payment.counterparty || choice.payment.description || words.form.paymentFrom),
    value: choice.key,
  })),
)
/** The payments ticked, in the order they were paid, among those on offer for the client chosen. */
const chosen = computed(() => choices.value.filter((choice) => form.value?.paidBy.includes(choice.key) ?? false))
/** The first ticked payment the invoice is paid in full without, or null. */
const notNeeded = computed(() => {
  if (parsedAmount.value === null) return null
  const applied = placedShares(parsedAmount.value, chosen.value)
  return chosen.value.find((_, index) => applied[index]! <= 0) ?? null
})
/** The payments the save places, or null when they are the ones the invoice held when the page opened. */
const placement = computed(() => {
  const ticked = chosen.value.map((choice) => choice.key)
  const same = ticked.length === heldPaidBy.value.length && ticked.every((key) => heldPaidBy.value.includes(key))
  return same ? null : chosen.value
})

function optionalDate(text: string): CivilDate | null | undefined {
  return text.trim() === '' ? null : (parseCivilDate(text.trim()) ?? undefined)
}

const errors = computed(() => {
  const fields = form.value?.fields ?? blankFields()
  const issued = parseCivilDate(fields.issued.trim())
  const due = optionalDate(fields.due)
  const from = optionalDate(fields.period_from)
  const to = optionalDate(fields.period_to)
  const dates = invoiceDatesProblems(issued, due ?? null, from ?? null, to ?? null)
  return {
    number: fields.number.trim() === '' ? words.form.numberError : null,
    client: fields.client === '' ? words.form.clientError : null,
    issued: issued === null ? words.form.issuedError : null,
    due: due === undefined ? words.form.dueError : dates.due === 'before-issue' ? words.form.dueBeforeIssue : null,
    paidBy: notNeeded.value === null ? null : words.form.notNeeded(dayLabel(notNeeded.value.payment.date)),
    period: from === undefined || to === undefined ? words.form.periodError : dates.period === 'one-end' ? words.form.periodBoth : dates.period === 'order' ? words.form.periodOrder : null,
  }
})

const valid = computed(() => Object.values(errors.value).every((error) => error === null) && linesProblems.value.length === 0)

async function save(): Promise<void> {
  markTried()
  const shown = form.value
  const { records, workbook } = state
  if (shown === null || !valid.value || parsedAmount.value === null || records === null || records === undefined || workbook === null || workbook === undefined) return
  const issued = parseCivilDate(shown.fields.issued.trim())
  if (issued === null) return
  const from = optionalDate(shown.fields.period_from) ?? null
  const to = optionalDate(shown.fields.period_to) ?? null
  const number = shown.fields.number.trim()
  const client = shown.fields.client.trim().toLowerCase()
  const due = optionalDate(shown.fields.due) ?? null
  const deliveryPeriod = from === null || to === null ? null : { from, to }
  const before = stored.value?.record ?? null
  const books = { records, workbook }
  let after: Invoice
  if (before === null) {
    after = { number, client, item: registerItemOf(parsedLines.value), lines: parsedLines.value, amount: parsedAmount.value, issued, due, deliveryPeriod, id: invoiceIdOf({ client, number }) }
  } else {
    const changedField = (field: Field): boolean => shown.fields[field] !== opened.value?.fields[field]
    after = changedInvoice(before, {
      ...(changedField('number') ? { number } : {}),
      ...(changedField('client') ? { client } : {}),
      ...(linesChanged.value ? { lines: parsedLines.value } : {}),
      ...(changedField('issued') ? { issued } : {}),
      ...(changedField('due') ? { due } : {}),
      ...(changedField('period_from') || changedField('period_to') ? { deliveryPeriod } : {}),
    })
  }
  const written = await writes.write(before === null ? words.form.added : words.form.saved, (unit) => writeInvoice(unit, books, before, after, placement.value), {
    failedTitle: before === null ? words.form.notAdded : words.form.notSaved,
  })
  if (!written) return
  leaving.value = true
  if (before === null) page.value?.leave(INVOICES_LINK)
  // A new number or client leaves the page the person came from naming no invoice, so the invoice's new page takes its place.
  else if (after.id !== before.id) page.value?.leaveTo(invoiceLink(after))
  else page.value?.leave(invoiceLink(after))
}

async function remove(): Promise<void> {
  const before = stored.value?.record ?? null
  if (before === null) return
  leaving.value = true
  const removed = await writes.write(words.form.deleted, (unit) => removeInvoice(unit, state.records?.items ?? NO_RECORDS, before), { key: 'delete', failedTitle: words.form.notDeleted })
  if (removed) page.value?.leaveTo(INVOICES_LINK)
  else leaving.value = false
}
</script>

<template>
  <EditPage
    ref="page"
    :back="back"
    :state="pageState"
    :title="adding ? words.form.addTitle : words.form.editTitle"
    :description="adding ? words.form.addDescription : words.page.named(number)"
    :missing="missing"
    form-id="invoice-form"
    :changed="changed"
    :adding="adding"
    :loading="writes.saving('save')"
    :disabled="writes.busy.value || writes.refused.value"
    test-id="invoice"
    :keeps-typed="keepsTyped"
    class="max-w-measure"
    data-testid="invoice-edit-page"
    @save="save"
  >
    <FormGrid v-if="form !== null" data-testid="invoice-form">
      <UFormField :label="words.form.number" :error="(tried && errors.number) || false" :help="adding && latest !== null ? words.form.numberNewest(latest.number) : words.form.numberOnce">
        <UInput v-model="form.fields.number" class="w-full" data-testid="invoice-number" />
      </UFormField>
      <ClientField
        v-model="form.fields.client"
        :label="words.form.client"
        :error="(tried && errors.client) || false"
        :help="words.form.clientHelp"
        :items="clientItems"
        :placeholder="words.form.clientPlaceholder"
        :new-client="newClientLink('client')"
        test-id="invoice-client"
      />
      <InvoiceLinesEditor v-model:lines="form.lines" :total="total" :client="form.fields.client" :disabled="writes.refused.value" :problems="tried ? linesProblems : []" class="sm:col-span-2" />
      <UFormField :label="words.form.issued" :error="(tried && errors.issued) || false" :help="words.form.issuedHelp">
        <DayField v-model="form.fields.issued" class="w-full" data-testid="invoice-issued" />
      </UFormField>
      <UFormField :label="words.form.due" :error="(tried && errors.due) || false" :help="words.form.dueHelp">
        <DayField v-model="form.fields.due" class="w-full" data-testid="invoice-due" />
      </UFormField>
      <UFormField :label="words.form.workFrom" :error="(tried && errors.period) || false">
        <DayField v-model="form.fields.period_from" class="w-full" />
      </UFormField>
      <UFormField :label="words.form.workTo">
        <DayField v-model="form.fields.period_to" class="w-full" />
      </UFormField>
      <p class="-mt-2 max-w-prose type-aside">{{ words.form.periodHelp }}</p>
      <UFormField
        v-if="paymentItems.length > 0"
        :label="words.form.paidBy"
        :help="words.form.paidByHelp"
        :error="(tried && errors.paidBy) || false"
        :ui="{ help: 'max-w-prose' }"
        class="sm:col-span-2"
      >
        <PaymentsSelect v-model="form.paidBy" data-testid="invoice-paid-by" :payments="paymentItems" :none="words.form.notPaid" :search="words.form.searchPayments" />
      </UFormField>
    </FormGrid>
    <template #start>
      <UButton
        v-if="!adding && stored !== null"
        :label="words.form.delete"
        icon="i-lucide-trash-2"
        color="error"
        variant="ghost"
        :loading="writes.saving('delete')"
        :disabled="writes.busy.value || writes.refused.value"
        data-testid="invoice-delete"
        @click="remove"
      />
    </template>
  </EditPage>
</template>
