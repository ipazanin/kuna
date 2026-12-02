<script setup lang="ts">
import { computed, ref, useTemplateRef, watch } from 'vue'
import { useRoute } from 'vue-router'
import UButton from '@nuxt/ui/components/Button.vue'
import UFormField from '@nuxt/ui/components/FormField.vue'
import UInput from '@nuxt/ui/components/Input.vue'
import USelect from '@nuxt/ui/components/Select.vue'
import USwitch from '@nuxt/ui/components/Switch.vue'

import { amountForTyping, typedAmount } from '../../../../../../shared/money/typedAmount'
import { amountText } from '../../../../../../shared/storage/domain/recordFields'
import type { ReadRecord } from '../../../../../../shared/storage/domain/recordsRead'
import { refusalOr } from '../../../../../../shared/storage/domain/storedFields'
import type { StoredFields } from '../../../../../../shared/storage/domain/storedFields'
import { useRecordWrites } from '../../../../../../shared/storage/presentation/useRecordWrites'
import DayField from '../../../../../../shared/ui/DayField.vue'
import EditPage from '../../../../../../shared/ui/EditPage.vue'
import FormGrid from '../../../../../../shared/ui/FormGrid.vue'
import MoneyInput from '../../../../../../shared/ui/MoneyInput.vue'
import OptionalSelect from '../../../../../../shared/ui/OptionalSelect.vue'
import { detailsStateOf } from '../../../../../../shared/ui/detailsPage'
import { useTried } from '../../../../../../shared/ui/useTried'
import { words as bookWords } from '../../../../workbook/application/words'
import { useWorkbook } from '../../../../workbook/application/workbookStore'
import type { CompanyBookProblem } from '../../../../workbook/domain/companyBookProblem'
import { recordsOfKindIn } from '../../../../workbook/domain/readWorkbook'
import { draftTextOf, fieldsOfDrafts } from '../../../../workbook/domain/recordDrafts'
import { ASSET_GROUPS } from '../../domain/assets/assets'
import type { Asset, AssetGroup } from '../../domain/assets/assets'
import { assetFieldOf, assetOfFields, readAssets } from '../../domain/assets/assetsReading'
import { readGrants } from '../../domain/grants/grantsReading'
import { ASSET_RECORDS, GRANT_RECORDS } from '../../domain/hrDooKinds'
import { ASSET_WRITES } from '../../domain/hrDooWrites'
import { assetColumns } from '../editorColumns'
import { words as packWords } from '../words'
import { ASSETS_LINK, COMPANY_ASSET_NEW_ROUTE, assetIdNamed, assetLink } from './assetLinks'
import { words } from './words'

/**
 * Adds an asset, or edits the one `?asset=` names: every field the asset rows edit, saved in one write with Undo. It starts from the
 * asset's stored fields, so the payment it is linked to is kept, and it refuses what the rows refuse, each reason under its field.
 */
const store = useWorkbook()
const { state } = store
const writes = useRecordWrites(store)
const route = useRoute()
const page = useTemplateRef('page')

const said = words.assetForm
const columns = packWords.assetColumns

type TextField = 'asset' | 'ledger_reference' | 'note'
type DateField = 'bought' | 'in_use' | 'disposed'

interface AssetForm {
  texts: Record<TextField, string>
  days: Record<DateField, string>
  costNet: string
  group: AssetGroup
  doubled: boolean
  fundedBy: string
}

const adding = computed(() => route.path === COMPANY_ASSET_NEW_ROUTE)
const id = computed(() => assetIdNamed(route.query.asset))
const kindRead = computed(() => (state.records === null || state.records === undefined ? null : recordsOfKindIn(state.records, ASSET_RECORDS)))
const grantSlugs = computed(() => (state.records === null || state.records === undefined ? [] : readGrants(recordsOfKindIn(state.records, GRANT_RECORDS)).facts.map((grant) => grant.slug)))
const columnsOfRows = computed(() => assetColumns(grantSlugs.value))
const stored = computed((): ReadRecord<Asset> | null => (adding.value ? null : (kindRead.value?.records.find((candidate) => candidate.record.id === id.value) ?? null)))

function formOf(record: ReadRecord<Asset> | null): AssetForm {
  const fields = record?.fields ?? {}
  const text = (name: string) => draftTextOf(fields[name], columnsOfRows.value.find((column) => column.name === name)?.kind ?? 'text')
  return {
    texts: { asset: text('asset'), ledger_reference: text('ledger_reference'), note: text('note') },
    days: { bought: text('bought'), in_use: text('in_use'), disposed: text('disposed') },
    costNet: record === null ? '' : amountForTyping(record.record.costNet),
    group: record?.record.group ?? 'computers',
    doubled: record?.record.doubledRate ?? false,
    fundedBy: record?.record.fundedBy ?? '',
  }
}

const form = ref<AssetForm | null>(null)
/** The form as the page opened it, which tells what was changed since. */
const opened = ref<AssetForm | null>(null)
/** Holds the page on the asset while its save or delete leaves, since a deleted asset is gone from the books first. */
const leaving = ref(false)

function fill(): void {
  if (!adding.value && stored.value === null) return
  form.value = formOf(stored.value)
  opened.value = formOf(stored.value)
}
watch([adding, id], () => {
  form.value = null
  fill()
})
watch(stored, () => {
  if (form.value === null) fill()
})
fill()

const changed = computed(() => form.value !== null && !leaving.value && JSON.stringify(form.value) !== JSON.stringify(opened.value))
const pageState = computed(() => detailsStateOf(state, form.value !== null && (adding.value || stored.value !== null || leaving.value)))
const named = computed(() => stored.value?.record.name ?? '')
const back = computed(() => (adding.value || stored.value === null ? { to: ASSETS_LINK, label: words.assetPage.allAssets } : { to: assetLink(stored.value.record), label: named.value }))
const missing = { title: words.assetPage.asset, line: words.assetPage.missing, description: words.assetPage.missingHelp, icon: 'i-lucide-package-x' }

const groups = ASSET_GROUPS.map((group) => ({ value: group, label: words.groups[group] }))
const grants = computed(() => grantSlugs.value.map((slug) => ({ value: slug, label: slug })))

/** The cost as typed: blank, the amount, or null for text that is no amount. */
const typedCost = computed(() => {
  const text = form.value?.costNet.trim() ?? ''
  return text === '' ? '' : typedAmount(text)
})

/** The asset's stored fields with what the form holds, as the rows would store them. */
const afterFields = computed((): StoredFields => {
  const shown = form.value
  const before = stored.value
  if (shown === null) return before?.fields ?? {}
  const draft = {
    ...shown.texts,
    ...shown.days,
    cost_net: typedCost.value === null ? shown.costNet : typedCost.value === '' ? '' : amountText(typedCost.value),
    group: shown.group,
    doubled: shown.doubled ? 'TRUE' : '',
    funded_by: shown.fundedBy,
  }
  return fieldsOfDrafts([{ saved: before === null ? null : 0, fields: draft }], columnsOfRows.value, before === null ? [] : [before])[0] ?? {}
})

const made = computed(() => refusalOr<Asset, CompanyBookProblem>(() => assetOfFields(afterFields.value, stored.value?.record.id ?? null)))

/** What the assets' reading would say of the record once written, leaving out what it says of the stored one today. */
const readingProblems = computed((): CompanyBookProblem[] => {
  const current = kindRead.value
  if (current === null || !('made' in made.value)) return []
  const before = stored.value
  const record = made.value.made
  const others = current.records.filter((candidate) => candidate !== before)
  const slugs = new Set(grantSlugs.value)
  const after = readAssets({ records: [...others, { record, id: record.id, label: '', fields: afterFields.value }], refused: [] }, slugs).problems.filter((problem) => problem.id === record.id)
  const known =
    before === null
      ? []
      : readAssets(current, slugs)
          .problems.filter((problem) => problem.id === before.record.id)
          .map((problem) => bookWords.bookProblem(problem.reason))
  return after.map((problem) => problem.reason).filter((reason) => !known.includes(bookWords.bookProblem(reason)))
})

const FIELD_NAMES: ReadonlySet<string> = new Set(assetColumns([]).map((column) => column.name))

/** Each field's problems in words, a problem about a field the page does not show under the name. */
const errors = computed(() => {
  const found: Record<string, string[]> = {}
  const add = (field: string, reason: string) => {
    const shown = FIELD_NAMES.has(field) ? field : 'asset'
    found[shown] = [...(found[shown] ?? []), reason]
  }
  if (typedCost.value === null) add('cost_net', said.amountError)
  if ('refused' in made.value) add(assetFieldOf(made.value.refused), bookWords.bookProblem(made.value.refused))
  for (const problem of readingProblems.value) add(assetFieldOf(problem), bookWords.bookProblem(problem))
  return Object.fromEntries(Object.entries(found).map(([field, reasons]) => [field, [...new Set(reasons)].join(' ')]))
})
const valid = computed(() => Object.keys(errors.value).length === 0)
const { tried, markTried } = useTried()

function errorOf(field: string): string | false {
  return (tried.value && errors.value[field]) || false
}

async function save(): Promise<void> {
  markTried()
  if (!valid.value || !('made' in made.value)) return
  const before = stored.value
  const after = made.value.made
  const written = await writes.write(before === null ? said.added : said.saved, (unit) => (before === null ? unit.of(ASSET_WRITES).add(after) : unit.of(ASSET_WRITES).change(before.record, after)), {
    failedTitle: said.notSaved,
  })
  if (!written) return
  leaving.value = true
  if (adding.value) page.value?.leave(ASSETS_LINK)
  else page.value?.leave(assetLink(after))
}

async function remove(): Promise<void> {
  const before = stored.value
  if (before === null) return
  leaving.value = true
  const removed = await writes.write(said.deleted, (unit) => unit.of(ASSET_WRITES).remove(before.record), { key: 'delete', failedTitle: said.notDeleted })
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
    form-id="asset-form"
    :changed="changed"
    :save-label="adding ? said.add : said.save"
    :save-icon="adding ? 'i-lucide-plus' : 'i-lucide-save'"
    :loading="writes.saving('save')"
    :disabled="writes.busy.value || writes.refused.value"
    test-id="asset"
    class="max-w-measure"
    data-testid="asset-edit-page"
    @save="save"
  >
    <FormGrid v-if="form !== null" data-testid="asset-form">
      <UFormField :label="columns.asset" :error="errorOf('asset')" class="sm:col-span-2">
        <UInput v-model="form.texts.asset" class="w-full" data-testid="asset-name" />
      </UFormField>
      <UFormField :label="columns.bought" :error="errorOf('bought')">
        <DayField v-model="form.days.bought" class="w-full" data-testid="asset-bought" />
      </UFormField>
      <UFormField :label="columns.in_use" :help="said.inUseHelp" :error="errorOf('in_use')">
        <DayField v-model="form.days.in_use" class="w-full" data-testid="asset-in-use" />
      </UFormField>
      <UFormField :label="columns.cost_net" :error="errorOf('cost_net')">
        <MoneyInput v-model="form.costNet" class="w-full" data-testid="asset-cost-net" />
      </UFormField>
      <UFormField :label="columns.group" :error="errorOf('group')">
        <USelect v-model="form.group" :items="groups" class="w-full" data-testid="asset-group" />
      </UFormField>
      <UFormField :label="columns.disposed" :error="errorOf('disposed')">
        <DayField v-model="form.days.disposed" class="w-full" data-testid="asset-disposed" />
      </UFormField>
      <UFormField :label="columns.funded_by" :error="errorOf('funded_by')">
        <OptionalSelect v-model="form.fundedBy" :items="grants" :none="columns.noGrant" :search="false" class="w-full" data-testid="asset-funded-by" />
      </UFormField>
      <UFormField :label="columns.ledger_reference" :help="said.referenceHelp" :error="errorOf('ledger_reference')" class="sm:col-span-2">
        <UInput v-model="form.texts.ledger_reference" class="w-full" data-testid="asset-ledger-reference" />
      </UFormField>
      <UFormField :label="columns.note" :error="errorOf('note')" class="sm:col-span-2">
        <UInput v-model="form.texts.note" class="w-full" data-testid="asset-note" />
      </UFormField>
      <UFormField :help="said.doubledHelp" :error="errorOf('doubled')" class="sm:col-span-2">
        <USwitch v-model="form.doubled" :label="columns.doubled" data-testid="asset-doubled" />
      </UFormField>
    </FormGrid>
    <template #start>
      <UButton
        v-if="!adding && stored !== null"
        :label="said.delete"
        icon="i-lucide-trash-2"
        color="error"
        variant="ghost"
        :loading="writes.saving('delete')"
        :disabled="writes.busy.value || writes.refused.value"
        data-testid="asset-delete"
        @click="remove"
      />
    </template>
  </EditPage>
</template>
