<script setup lang="ts">
import { computed, ref, useTemplateRef, watch } from 'vue'
import { useRoute } from 'vue-router'
import UButton from '@nuxt/ui/components/Button.vue'
import UFormField from '@nuxt/ui/components/FormField.vue'
import UInput from '@nuxt/ui/components/Input.vue'
import USwitch from '@nuxt/ui/components/Switch.vue'

import { today } from '../../../../shared/calendar/civilDate'
import { monthLabel } from '../../../../shared/calendar/monthLabel'
import { monthOf } from '../../../../shared/calendar/monthKey'
import { refusalOr } from '../../../../shared/storage/domain/storedFields'
import { useRecordWrites } from '../../../../shared/storage/presentation/useRecordWrites'
import { capitalised } from '../../../../shared/text/capitalised'
import { ibanListOf } from '../../../../shared/text/iban'
import EditPage from '../../../../shared/ui/EditPage.vue'
import FormGrid from '../../../../shared/ui/FormGrid.vue'
import IbanTagsField from '../../../../shared/ui/IbanTagsField.vue'
import { detailsStateOf } from '../../../../shared/ui/detailsPage'
import { useTried } from '../../../../shared/ui/useTried'
import { expectedInvoices } from '../../billingPlan/domain/expectedInvoices'
import { planItemsOf } from '../../billingPlan/domain/planItems'
import { useWorkbook } from '../../workbook/application/workbookStore'
import { words as bookWords } from '../../workbook/application/words'
import type { CompanyBookProblem } from '../../workbook/domain/companyBookProblem'
import { clientFieldsWith, clientOfFields } from '../../workbook/domain/clientsReading'
import type { ClientRecord, ClientTextField } from '../../workbook/domain/clientsReading'
import { recordsOfKindIn } from '../../workbook/domain/readWorkbook'
import type { ReadRecord } from '../../../../shared/storage/domain/recordsRead'
import { CLIENT_WRITES, clientCellsOf, clientChecksOf } from '../application/clientWrites'
import { words as writeWords } from '../application/words'
import { clientChangeRefusals } from '../domain/clientGuards'
import type { ClientEdit, ClientRefusal } from '../domain/clientGuards'
import { openRowsFor, templatedLines } from '../domain/invoiceLines'
import { templateOfText, templateProblems } from '../domain/invoiceTemplate'
import type { InvoiceTemplateLine } from '../domain/invoiceTemplate'
import ClientLinesField from './ClientLinesField.vue'
import { CLIENTS_LINK, COMPANY_CLIENT_NEW_ROUTE, clientLink, clientSlugNamed } from './invoicingLinks'
import { words } from './words'

/**
 * Adds a client, or edits the one `?client=` names by its short name: every field of it, its invoice lines among them, saved in
 * one write with Undo. It starts from the client's stored fields, so a field it does not show is kept, and it refuses what the
 * clients grid refuses. Stored lines the reader doubts block Save only once they are changed, so an IBAN can be fixed without them.
 * Delete shows only while nothing names the client, and the reason in its place otherwise.
 */
const store = useWorkbook()
const { state } = store
const writes = useRecordWrites(store)
const route = useRoute()
const page = useTemplateRef('page')

type TextField = Exclude<ClientTextField, 'iban'>
const TEXT_FIELDS: readonly TextField[] = ['client', 'name', 'address', 'country', 'tax_id', 'invoice_mail', 'mail_language']

interface ClientForm {
  texts: Record<TextField, string>
  ibans: string[]
  reverseCharge: boolean
  lines: InvoiceTemplateLine[]
}

const adding = computed(() => route.path === COMPANY_CLIENT_NEW_ROUTE)
const slug = computed(() => clientSlugNamed(route.query.client) ?? '')
const stored = computed((): ReadRecord<ClientRecord> | null => (adding.value ? null : (state.records?.clients.records.find((candidate) => candidate.record.slug === slug.value) ?? null)))

function formOf(record: ReadRecord<ClientRecord> | null): ClientForm {
  const client = record?.record
  return {
    texts: {
      client: client?.slug ?? '',
      name: client?.name ?? '',
      address: client?.invoicing.address ?? '',
      country: client?.invoicing.country ?? '',
      tax_id: client?.invoicing.taxId ?? '',
      invoice_mail: client?.invoicing.invoiceMail ?? '',
      mail_language: client?.invoicing.mailLanguage ?? '',
    },
    ibans: [...(client?.ibans ?? [])],
    reverseCharge: client?.invoicing.reverseCharge ?? false,
    // Lines the reader doubts still show, so they can be fixed here.
    lines: templateOfText(record?.fields.invoice_lines?.text ?? ''),
  }
}

const form = ref<ClientForm | null>(null)
/** The form as the page opened it, which tells what was changed since. */
const opened = ref<ClientForm | null>(null)
/** Holds the page on the client while its save or delete leaves, since a renamed or deleted client is gone from the books first. */
const leaving = ref(false)

function fill(): void {
  if (!adding.value && stored.value === null) return
  form.value = formOf(stored.value)
  opened.value = formOf(stored.value)
}
watch([adding, slug], () => {
  form.value = null
  fill()
})
watch(stored, () => {
  if (form.value === null) fill()
})
fill()

const changed = computed(() => form.value !== null && !leaving.value && JSON.stringify(form.value) !== JSON.stringify(opened.value))
const pageState = computed(() => detailsStateOf(state, form.value !== null && (adding.value || stored.value !== null || leaving.value)))

const back = computed(() =>
  adding.value || stored.value === null ? { to: CLIENTS_LINK, label: words.clientPage.allClients } : { to: clientLink(slug.value), label: stored.value.record.name || slug.value },
)
const missing = { title: words.clientPage.client, line: words.clientPage.missing, description: words.clientPage.missingHelp, icon: 'i-lucide-user-x' }
const title = computed(() => (adding.value ? words.clientPage.addTitle : words.clientPage.editTitle))
const description = computed(() => (adding.value || stored.value === null ? '' : stored.value.record.name || slug.value))

/** The client's stored fields with what the form holds. */
const afterFields = computed(() => {
  const shown = form.value
  if (shown === null) return stored.value?.fields ?? {}
  return clientFieldsWith(stored.value?.fields ?? {}, {
    texts: { ...shown.texts, iban: shown.ibans.join(', ') },
    reverseCharge: shown.reverseCharge,
    lines: shown.lines.map((line) => ({ text: line.text.trim(), items: line.items })),
  })
})

const linesChanged = computed(() => JSON.stringify(form.value?.lines ?? []) !== JSON.stringify(opened.value?.lines ?? []))
const lineProblems = computed(() => (linesChanged.value && form.value !== null ? templateProblems(form.value.lines) : []))

/** What the clients grid's write would refuse of an edit to this client, said in words. */
function refusalsOf(edit: (before: ReadRecord<ClientRecord> | null) => ClientEdit): ClientRefusal[] {
  const records = state.records
  if (records === null || records === undefined) return []
  const before = stored.value
  const untouched = records.clients.records.filter((other) => other !== before).map((other) => clientCellsOf(other.fields))
  return clientChangeRefusals([edit(before)], untouched, clientChecksOf({ of: (kind) => recordsOfKindIn(records, kind) }))
}

const refusals = computed(() => refusalsOf((before) => ({ before: before === null ? null : clientCellsOf(before.fields), after: clientCellsOf(afterFields.value) })))
/** Why the client cannot be deleted, such as invoices that name it, or null while it can. */
const deleteRefused = computed(() => {
  if (stored.value === null) return null
  const found = refusalsOf((before) => ({ before: before === null ? null : clientCellsOf(before.fields), after: null })).map(writeWords.clientRefusal)
  return found.length === 0 ? null : found.join(' ')
})

function refusalOf(field: 'client' | 'iban'): string | null {
  const found = refusals.value.filter((refusal) => refusal.field === field).map(writeWords.clientRefusal)
  return found.length === 0 ? null : found.join(' ')
}

const made = computed(() => refusalOr<ClientRecord, CompanyBookProblem>(() => clientOfFields(afterFields.value)))

const errors = computed(() => {
  const client = (form.value?.texts.client.trim() ?? '') === '' ? words.clientPage.needsName : refusalOf('client')
  const iban = ibanListOf(form.value?.ibans.join(', ') ?? '').length === 0 ? words.clientPage.needsIban : refusalOf('iban')
  // The fields say a missing name and a missing IBAN at once, while the factory refuses with the first only, so its words show only for a refusal the fields miss.
  const unsaid = client === null && iban === null && 'refused' in made.value ? bookWords.bookProblem(made.value.refused) : null
  return {
    client: client ?? unsaid,
    iban,
    lines: (form.value?.lines ?? []).map((_, index) => {
      const found = lineProblems.value.filter((problem) => problem.line === index).map((problem) => writeWords.templateProblem(problem))
      return found.length === 0 ? null : capitalised(found.join(', '))
    }),
  }
})

const valid = computed(() => errors.value.client === null && errors.value.iban === null && errors.value.lines.every((error) => error === null))
const { tried, markTried } = useTried()

/** The client's short name as the form spells it, which the plan and the preview read. */
const typedSlug = computed(() => form.value?.texts.client.trim().toLowerCase() ?? '')
const previewDay = today()
const preview = computed(() => {
  const workbook = state.workbook
  if (workbook === null || workbook === undefined || form.value === null) return []
  const open = openRowsFor(expectedInvoices(workbook.billingPlan, workbook.invoices), adding.value ? typedSlug.value : slug.value, previewDay)
  return templatedLines(open, form.value.lines, form.value.texts.mail_language, previewDay)
})
const previewMonth = monthLabel(monthOf(previewDay))
const planItems = computed(() => planItemsOf(state.workbook?.billingPlan ?? [], adding.value ? typedSlug.value : slug.value))

async function save(): Promise<void> {
  markTried()
  if (!valid.value || !('made' in made.value) || form.value === null || state.records === null || state.records === undefined) return
  const before = stored.value
  const after = made.value.made
  const written = await writes.write(
    before === null ? words.clientPage.added : words.clientPage.saved,
    (unit) => (before === null ? unit.of(CLIENT_WRITES).add(after) : unit.of(CLIENT_WRITES).change(before.record, after)),
    { failedTitle: words.clientPage.notSaved },
  )
  if (!written) return
  leaving.value = true
  if (adding.value) page.value?.leave(CLIENTS_LINK)
  // A new short name leaves the page the person came from naming no client, so the renamed client's page takes its place.
  else if (after.slug !== slug.value) page.value?.leaveTo(clientLink(after.slug))
  else page.value?.leave(clientLink(after.slug))
}

async function remove(): Promise<void> {
  const before = stored.value
  if (before === null) return
  leaving.value = true
  const removed = await writes.write(words.clientPage.deleted, (unit) => unit.of(CLIENT_WRITES).remove(before.record), { key: 'delete', failedTitle: words.clientPage.notDeleted })
  if (removed) page.value?.leaveTo(CLIENTS_LINK)
  else leaving.value = false
}

const fieldHelp: Partial<Record<TextField, string>> = {
  client: words.clientPage.clientHelp,
  name: words.clientPage.nameHelp,
  mail_language: words.clientPage.mailLanguageHelp,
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
    form-id="client-form"
    :changed="changed"
    :save-label="adding ? words.clientPage.add : words.clientPage.save"
    :save-icon="adding ? 'i-lucide-plus' : 'i-lucide-save'"
    :loading="writes.saving('save')"
    :disabled="writes.busy.value || writes.refused.value"
    test-id="client"
    class="max-w-measure"
    data-testid="client-edit-page"
    @save="save"
  >
    <FormGrid v-if="form !== null" data-testid="client-form">
      <template v-for="field in TEXT_FIELDS" :key="field">
        <UFormField
          :label="words.clientColumns[field]"
          v-bind="fieldHelp[field] === undefined ? {} : { help: fieldHelp[field] }"
          :error="(tried && field === 'client' && errors.client) || false"
          :class="{ 'sm:col-span-2': field === 'address' }"
        >
          <UInput v-model="form.texts[field]" class="w-full" v-bind="field === 'mail_language' ? { placeholder: 'en' } : {}" :data-testid="`client-${field}`" />
        </UFormField>
        <UFormField v-if="field === 'name'" :label="words.clientColumns.iban" :help="words.clientPage.ibansHelp" :error="(tried && errors.iban) || false" class="sm:col-span-2">
          <IbanTagsField v-model="form.ibans" class="w-full" data-testid="client-ibans" />
        </UFormField>
      </template>
      <UFormField :help="words.clientPage.reverseChargeHelp" class="sm:col-span-2">
        <USwitch v-model="form.reverseCharge" :label="words.clientColumns.reverse_charge" data-testid="client-reverse-charge" />
      </UFormField>
      <ClientLinesField v-model="form.lines" :plan-items="planItems" :errors="tried ? errors.lines : []" :preview="preview" :month="previewMonth" :disabled="writes.refused.value" />
    </FormGrid>
    <template #start>
      <template v-if="!adding && stored !== null">
        <p v-if="deleteRefused !== null" class="type-caption" data-testid="client-delete-refused">{{ deleteRefused }}</p>
        <UButton
          v-else
          :label="words.clientPage.delete"
          icon="i-lucide-trash-2"
          color="error"
          variant="ghost"
          :loading="writes.saving('delete')"
          :disabled="writes.busy.value || writes.refused.value"
          data-testid="client-delete"
          @click="remove"
        />
      </template>
    </template>
  </EditPage>
</template>
