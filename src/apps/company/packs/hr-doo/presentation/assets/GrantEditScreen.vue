<script setup lang="ts">
import { computed, ref, useTemplateRef, watch } from 'vue'
import { useRoute } from 'vue-router'
import UButton from '@nuxt/ui/components/Button.vue'
import UFormField from '@nuxt/ui/components/FormField.vue'
import UInput from '@nuxt/ui/components/Input.vue'
import USelect from '@nuxt/ui/components/Select.vue'

import type { Money } from '../../../../../../shared/money/money'
import { amountForTyping } from '../../../../../../shared/money/typedAmount'
import type { ReadRecord } from '../../../../../../shared/storage/domain/recordsRead'
import { useRecordWrites } from '../../../../../../shared/storage/presentation/useRecordWrites'
import DayField from '../../../../../../shared/ui/DayField.vue'
import EditPage from '../../../../../../shared/ui/EditPage.vue'
import FormGrid from '../../../../../../shared/ui/FormGrid.vue'
import MoneyInput from '../../../../../../shared/ui/MoneyInput.vue'
import { detailsStateOf } from '../../../../../../shared/ui/detailsPage'
import { words as bookWords } from '../../../../workbook/application/words'
import { useWorkbook } from '../../../../workbook/application/workbookStore'
import { recordsOfKindIn } from '../../../../workbook/domain/readWorkbook'
import { draftTextOf } from '../../../../workbook/domain/recordDrafts'
import { useFactTabEditForm } from '../../../../workbook/presentation/useFactTabEditForm'
import { GRANT_RELEASES } from '../../domain/grants/grants'
import type { Grant, GrantRelease } from '../../domain/grants/grants'
import { grantFieldOf, grantOfFields } from '../../domain/grants/grantsReading'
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

/** Delete shows in place of the reason, such as assets the grant paid for, only while it is null. */
const { errorOf, trySave, deleteRefused } = useFactTabEditForm({
  rules: GRANT_WRITES,
  columns: GRANT_COLUMNS,
  make: grantOfFields,
  stored,
  draft: () => {
    const shown = form.value
    if (shown === null) return null
    return {
      fields: {
        ...shown.texts,
        ...shown.days,
        clawback_year1: clawbackStored(shown.texts.clawback_year1),
        clawback_year2: clawbackStored(shown.texts.clawback_year2),
        release: shown.release,
      },
      amounts: shown.money,
    }
  },
  fieldOf: grantFieldOf,
  nameField: 'grant',
  amountError: said.amountError,
  // A clawback that is neither the word nor an amount is said in the page's own word.
  reasonOf: (problem) => (problem.kind === 'pack' && (problem.problem as HrDooProblem).kind === 'not-whole-or-amount' ? said.clawbackError : bookWords.bookProblem(problem)),
})

async function save(): Promise<void> {
  const after = trySave()
  if (after === null) return
  const before = stored.value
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
    :adding="adding"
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
