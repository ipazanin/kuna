<script setup lang="ts">
import { computed, ref, useTemplateRef, watch } from 'vue'
import { useRoute } from 'vue-router'
import UButton from '@nuxt/ui/components/Button.vue'
import UFormField from '@nuxt/ui/components/FormField.vue'
import UInput from '@nuxt/ui/components/Input.vue'
import USelect from '@nuxt/ui/components/Select.vue'

import type { Money } from '../../../../../../shared/money/money'
import { amountForTyping, typedAmount } from '../../../../../../shared/money/typedAmount'
import { amountText } from '../../../../../../shared/storage/domain/recordFields'
import type { ReadRecord } from '../../../../../../shared/storage/domain/recordsRead'
import { refusalOr } from '../../../../../../shared/storage/domain/storedFields'
import type { StoredFields } from '../../../../../../shared/storage/domain/storedFields'
import type { FreshRecords } from '../../../../../../shared/storage/domain/writeRules'
import { useRecordWrites } from '../../../../../../shared/storage/presentation/useRecordWrites'
import DayField from '../../../../../../shared/ui/DayField.vue'
import EditPage from '../../../../../../shared/ui/EditPage.vue'
import FormGrid from '../../../../../../shared/ui/FormGrid.vue'
import MoneyInput from '../../../../../../shared/ui/MoneyInput.vue'
import { detailsStateOf } from '../../../../../../shared/ui/detailsPage'
import { useTried } from '../../../../../../shared/ui/useTried'
import { words as bookWords } from '../../../../workbook/application/words'
import { useWorkbook } from '../../../../workbook/application/workbookStore'
import type { CompanyBookProblem } from '../../../../workbook/domain/companyBookProblem'
import { recordsOfKindIn } from '../../../../workbook/domain/readWorkbook'
import { draftTextOf, fieldsOfDrafts } from '../../../../workbook/domain/recordDrafts'
import { GRANT_RELEASES } from '../../domain/grants/grants'
import type { Grant, GrantRelease } from '../../domain/grants/grants'
import { GRANT_CODEC, grantFieldOf, grantOfFields, readGrants } from '../../domain/grants/grantsReading'
import { GRANT_RECORDS } from '../../domain/hrDooKinds'
import type { HrDooProblem } from '../../domain/hrDooProblem'
import { GRANT_WRITES } from '../../domain/hrDooWrites'
import { GRANT_COLUMNS } from '../editorColumns'
import { words as packWords } from '../words'
import { clawbackShown, clawbackStored } from './clawbackField'
import { ASSETS_LINK, COMPANY_GRANT_NEW_ROUTE, grantLink, grantSlugNamed } from './assetLinks'
import { words } from './words'

/**
 * Adds a grant, or edits the one `?grant=` names by its short name: every field the grant rows edit, saved in one write with Undo.
 * It starts from the grant's stored fields and refuses what the rows refuse, each reason under its field. Delete shows only while
 * no asset names the grant, and the reason in its place otherwise.
 */
const store = useWorkbook()
const { state } = store
const writes = useRecordWrites(store)
const route = useRoute()
const page = useTemplateRef('page')

const said = words.grantForm
const columns = packWords.grantColumns

type TextField = 'grant' | 'clawback_year1' | 'clawback_year2' | 'note'
type DateField = 'received' | 'period_from' | 'period_to' | 'employment_required_until'
type MoneyField = 'amount' | 'fixed_part' | 'variable_part'

interface GrantForm {
  texts: Record<TextField, string>
  days: Record<DateField, string>
  money: Record<MoneyField, string>
  release: GrantRelease
}

const adding = computed(() => route.path === COMPANY_GRANT_NEW_ROUTE)
const slug = computed(() => grantSlugNamed(route.query.grant) ?? '')
const kindRead = computed(() => (state.records === null || state.records === undefined ? null : recordsOfKindIn(state.records, GRANT_RECORDS)))
const stored = computed((): ReadRecord<Grant> | null => (adding.value ? null : (kindRead.value?.records.find((candidate) => candidate.record.slug === slug.value) ?? null)))

function formOf(record: ReadRecord<Grant> | null): GrantForm {
  const fields = record?.fields ?? {}
  const text = (name: string) => draftTextOf(fields[name], GRANT_COLUMNS.find((column) => column.name === name)?.kind ?? 'text')
  const typing = (amount: Money | undefined) => (amount === undefined ? '' : amountForTyping(amount))
  const grant = record?.record
  return {
    texts: { grant: text('grant'), clawback_year1: clawbackShown(text('clawback_year1')), clawback_year2: clawbackShown(text('clawback_year2')), note: text('note') },
    days: { received: text('received'), period_from: text('period_from'), period_to: text('period_to'), employment_required_until: text('employment_required_until') },
    money: { amount: typing(grant?.amount), fixed_part: typing(grant?.parts?.fixed), variable_part: typing(grant?.parts?.variable) },
    release: grant?.release ?? 'fixed-then-assets',
  }
}

const form = ref<GrantForm | null>(null)
/** The form as the page opened it, which tells what was changed since. */
const opened = ref<GrantForm | null>(null)
/** Holds the page on the grant while its save or delete leaves, since a renamed or deleted grant is gone from the books first. */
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
const named = computed(() => stored.value?.record.slug ?? '')
const back = computed(() => (adding.value || stored.value === null ? { to: ASSETS_LINK, label: words.grantPage.allGrants } : { to: grantLink(slug.value), label: named.value }))
const missing = { title: words.grantPage.grant, line: words.grantPage.missing, description: words.grantPage.missingHelp, icon: 'i-lucide-hand-coins' }

const releases = GRANT_RELEASES.map((release) => ({ value: release, label: columns.releases[release] }))

/** Each amount as typed: blank, the amount, or null for text that is no amount. */
const typedMoney = computed(() => {
  const money = form.value?.money
  const typed = (text: string | undefined): Money | '' | null => (text === undefined || text.trim() === '' ? '' : typedAmount(text.trim()))
  return { amount: typed(money?.amount), fixed_part: typed(money?.fixed_part), variable_part: typed(money?.variable_part) }
})

/** The grant's stored fields with what the form holds, as the rows would store them. */
const afterFields = computed((): StoredFields => {
  const shown = form.value
  const before = stored.value
  if (shown === null) return before?.fields ?? {}
  const moneyText = (field: MoneyField) => {
    const typed = typedMoney.value[field]
    return typed === null ? shown.money[field] : typed === '' ? '' : amountText(typed)
  }
  const draft = {
    ...shown.texts,
    ...shown.days,
    clawback_year1: clawbackStored(shown.texts.clawback_year1),
    clawback_year2: clawbackStored(shown.texts.clawback_year2),
    amount: moneyText('amount'),
    fixed_part: moneyText('fixed_part'),
    variable_part: moneyText('variable_part'),
    release: shown.release,
  }
  return fieldsOfDrafts([{ saved: before === null ? null : 0, fields: draft }], GRANT_COLUMNS, before === null ? [] : [before])[0] ?? {}
})

const made = computed(() => refusalOr<Grant, CompanyBookProblem>(() => grantOfFields(afterFields.value)))

/** The kinds the grants' write checks read, as the books on screen hold them. */
function freshRecords(): FreshRecords | null {
  const records = state.records
  return records === null || records === undefined ? null : { of: (kind) => recordsOfKindIn(records, kind) }
}

/** Why the write would be refused beyond the fields themselves, such as a short name an asset still uses, in words. */
function writeRefusals(after: Grant | null): readonly string[] {
  const fresh = freshRecords()
  const current = kindRead.value
  if (fresh === null || current === null) return []
  const before = stored.value
  const others = current.records.filter((candidate) => candidate !== before)
  const written = after === null ? null : { record: after, id: after.id, label: GRANT_CODEC.label(afterFields.value), fields: afterFields.value }
  const change = {
    edits: [{ before, after: written }],
    untouched: [...others, ...current.refused],
    before: current,
    after: { records: written === null ? others : [...others, written], refused: current.refused },
    undoing: false,
  }
  return GRANT_WRITES.refusals(change, fresh, fresh).map(bookWords.writeRefusal)
}

/** What the grants' reading would say of the record once written, leaving out what it says of the stored one today. */
const readingProblems = computed((): CompanyBookProblem[] => {
  const current = kindRead.value
  if (current === null || !('made' in made.value)) return []
  const before = stored.value
  const record = made.value.made
  const others = current.records.filter((candidate) => candidate !== before)
  const after = readGrants({ records: [...others, { record, id: record.id, label: '', fields: afterFields.value }], refused: [] }).problems.filter((problem) => problem.id === record.id)
  const known =
    before === null
      ? []
      : readGrants(current)
          .problems.filter((problem) => problem.id === before.record.id)
          .map((problem) => bookWords.bookProblem(problem.reason))
  return after.map((problem) => problem.reason).filter((reason) => !known.includes(bookWords.bookProblem(reason)))
})

const FIELD_NAMES: ReadonlySet<string> = new Set(GRANT_COLUMNS.map((column) => column.name))

/** A problem in words, with a clawback that is neither the word nor an amount said in the page's own word. */
function reasonOf(problem: CompanyBookProblem): string {
  return problem.kind === 'pack' && (problem.problem as HrDooProblem).kind === 'not-whole-or-amount' ? said.clawbackError : bookWords.bookProblem(problem)
}

/** Each field's problems in words, a problem about a field the page does not show under the short name. */
const errors = computed(() => {
  const found: Record<string, string[]> = {}
  const add = (field: string, reason: string) => {
    const shown = FIELD_NAMES.has(field) ? field : 'grant'
    found[shown] = [...(found[shown] ?? []), reason]
  }
  for (const [field, typed] of Object.entries(typedMoney.value)) if (typed === null) add(field, said.amountError)
  if ('refused' in made.value) add(grantFieldOf(made.value.refused), reasonOf(made.value.refused))
  for (const problem of readingProblems.value) add(grantFieldOf(problem), reasonOf(problem))
  if ('made' in made.value) for (const refusal of writeRefusals(made.value.made)) add('grant', refusal)
  return Object.fromEntries(Object.entries(found).map(([field, reasons]) => [field, [...new Set(reasons)].join(' ')]))
})
const valid = computed(() => Object.keys(errors.value).length === 0)
const { tried, markTried } = useTried()

function errorOf(field: string): string | false {
  return (tried.value && errors.value[field]) || false
}

/** Why the grant cannot be deleted, such as assets it paid for, or null while it can. */
const deleteRefused = computed(() => {
  if (stored.value === null) return null
  const found = writeRefusals(null)
  return found.length === 0 ? null : found.join(' ')
})

async function save(): Promise<void> {
  markTried()
  if (!valid.value || !('made' in made.value)) return
  const before = stored.value
  const after = made.value.made
  const written = await writes.write(before === null ? said.added : said.saved, (unit) => (before === null ? unit.of(GRANT_WRITES).add(after) : unit.of(GRANT_WRITES).change(before.record, after)), {
    failedTitle: said.notSaved,
  })
  if (!written) return
  leaving.value = true
  if (adding.value) page.value?.leave(ASSETS_LINK)
  // A new short name leaves the page the person came from naming no grant, so the renamed grant's page takes its place.
  else if (after.slug !== slug.value) page.value?.leaveTo(grantLink(after.slug))
  else page.value?.leave(grantLink(after.slug))
}

async function remove(): Promise<void> {
  const before = stored.value
  if (before === null) return
  leaving.value = true
  const removed = await writes.write(said.deleted, (unit) => unit.of(GRANT_WRITES).remove(before.record), { key: 'delete', failedTitle: said.notDeleted })
  if (removed) page.value?.leaveTo(ASSETS_LINK)
  else leaving.value = false
}
</script>

<template>
  <EditPage
    ref="page"
    :back="back"
    :state="pageState"
    :title="adding ? said.addTitle : said.editTitle"
    :description="adding ? '' : named"
    :missing="missing"
    form-id="grant-form"
    :changed="changed"
    :save-label="adding ? said.add : said.save"
    :save-icon="adding ? 'i-lucide-plus' : 'i-lucide-save'"
    :loading="writes.saving('save')"
    :disabled="writes.busy.value || writes.refused.value"
    test-id="grant"
    class="max-w-measure"
    data-testid="grant-edit-page"
    @save="save"
  >
    <FormGrid v-if="form !== null" data-testid="grant-form">
      <UFormField :label="columns.grant" :help="said.grantHelp" :error="errorOf('grant')">
        <UInput v-model="form.texts.grant" autocapitalize="none" class="w-full" data-testid="grant-name" />
      </UFormField>
      <UFormField :label="columns.received" :error="errorOf('received')">
        <DayField v-model="form.days.received" class="w-full" data-testid="grant-received" />
      </UFormField>
      <UFormField :label="columns.amount" :error="errorOf('amount')">
        <MoneyInput v-model="form.money.amount" class="w-full" data-testid="grant-amount" />
      </UFormField>
      <UFormField :label="columns.release" :error="errorOf('release')">
        <USelect v-model="form.release" :items="releases" class="w-full" data-testid="grant-release" />
      </UFormField>
      <UFormField :label="columns.fixed_part" :help="said.partsHelp" :error="errorOf('fixed_part')">
        <MoneyInput v-model="form.money.fixed_part" class="w-full" data-testid="grant-fixed-part" />
      </UFormField>
      <UFormField :label="columns.variable_part" :error="errorOf('variable_part')">
        <MoneyInput v-model="form.money.variable_part" class="w-full" data-testid="grant-variable-part" />
      </UFormField>
      <UFormField :label="columns.period_from" :error="errorOf('period_from')">
        <DayField v-model="form.days.period_from" class="w-full" data-testid="grant-period-from" />
      </UFormField>
      <UFormField :label="columns.period_to" :error="errorOf('period_to')">
        <DayField v-model="form.days.period_to" class="w-full" data-testid="grant-period-to" />
      </UFormField>
      <UFormField :label="columns.clawback_year1" :help="said.clawbackHelp" :error="errorOf('clawback_year1')">
        <UInput v-model="form.texts.clawback_year1" :placeholder="columns.clawbackPlaceholder" autocapitalize="none" class="w-full" data-testid="grant-clawback-year1" />
      </UFormField>
      <UFormField :label="columns.clawback_year2" :error="errorOf('clawback_year2')">
        <UInput v-model="form.texts.clawback_year2" :placeholder="columns.clawbackPlaceholder" autocapitalize="none" class="w-full" data-testid="grant-clawback-year2" />
      </UFormField>
      <UFormField :label="columns.employment_required_until" :error="errorOf('employment_required_until')">
        <DayField v-model="form.days.employment_required_until" class="w-full" data-testid="grant-employment-until" />
      </UFormField>
      <UFormField :label="columns.note" :error="errorOf('note')" class="sm:col-span-2">
        <UInput v-model="form.texts.note" class="w-full" data-testid="grant-note" />
      </UFormField>
    </FormGrid>
    <template #start>
      <template v-if="!adding && stored !== null">
        <p v-if="deleteRefused !== null" class="type-caption" data-testid="grant-delete-refused">{{ deleteRefused }}</p>
        <UButton
          v-else
          :label="said.delete"
          icon="i-lucide-trash-2"
          color="error"
          variant="ghost"
          :loading="writes.saving('delete')"
          :disabled="writes.busy.value || writes.refused.value"
          data-testid="grant-delete"
          @click="remove"
        />
      </template>
    </template>
  </EditPage>
</template>
