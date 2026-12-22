<script setup lang="ts">
import { computed, useTemplateRef, watch } from 'vue'
import { useRoute } from 'vue-router'
import UAlert from '@nuxt/ui/components/Alert.vue'
import UButton from '@nuxt/ui/components/Button.vue'
import UFormField from '@nuxt/ui/components/FormField.vue'

import { dayLabel } from '../../../../shared/calendar/dayLabel'
import { labelsOf } from '../../../../shared/categorising/domain/labels'
import { negateMoney, ZERO } from '../../../../shared/money/money'
import type { Money } from '../../../../shared/money/money'
import { partsOfWhole } from '../../../../shared/money/partsOfWhole'
import { amountForTyping, typedAmount } from '../../../../shared/money/typedAmount'
import type { RecordId } from '../../../../shared/storage/domain/recordId'
import { useRecordWrites } from '../../../../shared/storage/presentation/useRecordWrites'
import { language } from '../../../../shared/text/language'
import { plural } from '../../../../shared/text/translation'
import EditPage from '../../../../shared/ui/EditPage.vue'
import LabelsSelect from '../../../../shared/ui/LabelsSelect.vue'
import MoneyText from '../../../../shared/ui/MoneyText.vue'
import SplitEditor from '../../../../shared/ui/SplitEditor.vue'
import { givenParts, splitField } from '../../../../shared/ui/splitFields'
import type { SplitField } from '../../../../shared/ui/splitFields'
import { TONE_ICONS } from '../../../../shared/ui/toneText'
import { useEditPageForm } from '../../../../shared/ui/useEditPageForm'
import { useTried } from '../../../../shared/ui/useTried'
import { words as splitWords } from '../../../../shared/ui/words'
import { useTypedLabels } from '../../labels/presentation/useTypedLabels'
import { installedPack } from '../../packs/packContribution'
import { useDisplayNames } from '../../workbook/application/useDisplayNames'
import { words as bookWords } from '../../workbook/application/words'
import { useWorkbook } from '../../workbook/application/workbookStore'
import { storedItemsOfRow, storesItems } from '../../workbook/domain/rowItems'
import { NOTHING_STORED } from '../../workbook/domain/splits'
import type { SplitPart } from '../../workbook/domain/splits'
import { storedSplitsOf } from '../../workbook/domain/storedSplits'
import { useBookedWorkbook } from '../application/useBookedWorkbook'
import { useFilteredLedger } from '../application/useFilteredLedger'
import { invoicesSplitOff, removeSplit, splitRefusal, writeSplit } from '../application/splitWrites'
import type { SplitPartDraft } from '../application/splitWrites'
import CategoryPicker from './CategoryPicker.vue'
import { COMPANY_TRANSACTIONS_ROUTE, transactionLink, transactionNamed } from './transactionsLinks'
import { words } from './words'

/**
 * Splits the bank row `?transaction=` names into parts in categories, or edits or deletes its split, in one write with Undo. A row a
 * pack keeps whole, or one with a stored part that cannot be read, says why and takes no split.
 */

/** Settings, General, where the problem list names each record Kuna cannot read. */
const PROBLEMS_LINK = { path: '/company/settings', query: { tab: 'general' } }

const store = useWorkbook()
const { state } = store
const ledger = useFilteredLedger()
const booked = useBookedWorkbook()
const writes = useRecordWrites(store)
const names = useDisplayNames()
const route = useRoute()
const page = useTemplateRef('page')

/** The bank row as booked. */
const row = computed(() => (state.workbook === null ? null : transactionNamed(state.workbook.transactions, route.query.transaction)))
const back = computed(() =>
  row.value === null ? { to: COMPANY_TRANSACTIONS_ROUTE, label: words.page.allTransactions } : { to: transactionLink(row.value), label: row.value.counterparty || words.noCounterparty },
)
const missing = { title: words.page.transaction, line: words.page.missing, description: words.page.missingHelp, icon: 'i-lucide-search-x' }

/** The row's split as the figures count it, or null to split it. */
const split = computed(() => (row.value === null ? null : (booked.value?.splits.find((candidate) => candidate.row.id === row.value?.id) ?? null)))
/** What the books hold of the row's split as the app read it, a refused split's parts too. A change writes only the fields that differ, so a field left alone is never rewritten. */
const stored = computed(() => {
  const { records } = state
  return records === null || records === undefined || row.value === null ? NOTHING_STORED : storedSplitsOf(records)(row.value)
})

/** The split as typed: each part, which holds the stored part it opened, whose share it keeps while it keeps its category, and the labels of each part by its field. */
interface SplitForm {
  parts: SplitField<SplitPart>[]
  labels: Readonly<Record<number, readonly RecordId[]>>
}

const { tried, markTried, clearTried } = useTried()
/** Whether the books keep labels, which books from before items do not. */
const labelled = computed(() => state.records !== null && storesItems(state.records))
const typed = useTypedLabels()

const address = [() => route.query.transaction]
watch(address, () => {
  typed.forget()
  clearTried()
})
const { form, leaving, changed, pageState } = useEditPageForm({
  books: state,
  address,
  adding: () => false,
  named: () => (ledger.value === null ? null : row.value),
  fill: (shown): SplitForm => {
    const held = split.value?.parts ?? []
    const parts =
      held.length === 0
        ? [splitField<SplitPart>('', shown?.category ?? '', '', false), splitField<SplitPart>('', '', '', true)]
        : held.map((part, place) => {
            const rest = place === held.length - 1
            return splitField(rest ? '' : amountForTyping(part.amount < 0 ? negateMoney(part.amount) : part.amount), part.category, part.note, rest, part)
          })
    const itemLabels = state.workbook?.itemLabels
    return { parts, labels: Object.fromEntries(parts.flatMap((field) => (field.held === null ? [] : [[field.id, itemLabels?.get(field.held.id) ?? []]]))) }
  },
  // Each fill numbers its fields afresh, so a part is told apart by its place.
  compared: ({ parts, labels }) => parts.map(({ id, ...part }) => ({ ...part, labels: labels[id] ?? null })),
})
const parts = computed(() => form.value?.parts ?? [])

/** Every label the row's items carry, which a part added in the editor starts with. */
const rowLabels = computed(() => {
  const records = state.records
  return records === null || records === undefined || row.value === null ? [] : labelsOf(storedItemsOfRow(records.items, row.value))
})

function labelsOfField(field: SplitField<SplitPart>): readonly RecordId[] {
  return form.value?.labels[field.id] ?? rowLabels.value
}

function labelField(field: SplitField<SplitPart>, labels: readonly RecordId[]): void {
  if (form.value !== null) form.value.labels = { ...form.value.labels, [field.id]: labels }
}

/** The row read positive, since every part takes its sign. */
const whole = computed(() => {
  const amount = row.value?.amount ?? ZERO
  return amount < 0 ? negateMoney(amount) : amount
})

/** Why a pack keeps the row whole, in the pack's words, or null when it may be split. */
const keptWhole = computed(() => {
  const why = row.value === null ? undefined : booked.value?.rowsKeptWhole.get(row.value.id)
  return why === undefined ? null : installedPack().keptInWords(why, language)
})

function categoryError(part: SplitField<SplitPart>): string | null {
  return part.category === '' ? words.splitPage.chooseCategory : null
}

/** The parts placed in the row, or why they cannot be, or null while a part lacks an amount or a category, which its field says. */
const outcome = computed(() => {
  const given = givenParts(parts.value, typedAmount)
  return given === null || parts.value.some((part) => categoryError(part) !== null) ? null : partsOfWhole(whole.value, given)
})

/** The parts as the write takes them, signed as the row, or null while they cannot be placed. */
const drafts = computed((): SplitPartDraft[] | null => {
  const placed = outcome.value
  const shown = row.value
  if (placed === null || 'refused' in placed || shown === null) return null
  const signed = (amount: Money): Money => (shown.amount < 0 ? negateMoney(amount) : amount)
  return parts.value.map((part, index) => ({
    amount: signed(placed.parts[index]!),
    category: part.category,
    note: part.note,
    opened: part.held,
    ...(labelled.value ? { labels: labelsOfField(part) } : {}),
  }))
})

/** Why the books refuse the split as given, or its removal with none, or null, so the page says so before Save. */
function booksRefusal(given: readonly SplitPartDraft[] | null): string | null {
  const { records, workbook } = state
  const shown = row.value
  if (records === null || records === undefined || workbook === null || workbook === undefined || shown === null) return null
  const refused = splitRefusal({ records, workbook }, shown, stored.value, given)
  return refused === null ? null : bookWords.writeRefusal(refused)
}

const refusal = computed(() => {
  if (outcome.value !== null && 'refused' in outcome.value) return splitWords.split.refusals[outcome.value.refused]
  return drafts.value === null ? null : booksRefusal(drafts.value)
})

/** Why the split cannot be taken off, or null. */
const deleteRefusal = computed(() => (stored.value.parts.length === 0 ? null : booksRefusal(null)))

/** Why Delete split is off, unless the refusal under the parts already says the same once Save was tried. */
const deleteReason = computed(() => (tried.value && refusal.value === deleteRefusal.value ? null : deleteRefusal.value))

/** Whether a stored part cannot be read, which keeps any split of the row from counting until it is fixed in the workbook, so the page offers no split. */
const unreadable = computed(() => keptWhole.value === null && stored.value.unreadable > 0)

/** How many stored parts a save replaces although they do not count, since the guards refused their split. */
const refusedParts = computed(() => (stored.value.refused ? stored.value.parts.length : 0))

async function save(): Promise<void> {
  markTried()
  const given = drafts.value
  const { records, workbook } = state
  const shown = row.value
  const categories = ledger.value?.workbook.categories
  if (given === null || refusal.value !== null || records === null || records === undefined || workbook === null || workbook === undefined || shown === null || categories === undefined) return
  const title = split.value === null ? plural(words.splitInParts(given.length), given.length) : words.splitPage.saved
  const freed = invoicesSplitOff({ records, workbook }, shown, stored.value, given)
  const carried = new Set(given.flatMap((draft) => draft.labels ?? []))
  const work = (unit: Parameters<typeof writeSplit>[0]) => {
    typed.addCarried(unit, carried)
    writeSplit(unit, records, shown, stored.value, given, categories)
  }
  const saved = await writes.write(freed.length === 0 ? title : words.splitPage.takenOff(title, freed), work, {
    description: [words.splitPage.paymentOf(shown.counterparty, shown.amount), ...(stored.value.refused ? [words.splitPage.noUndo] : [])].join(' '),
    failedTitle: words.splitPage.notSaved,
  })
  if (!saved) return
  leaving.value = true
  page.value?.leave(transactionLink(shown))
}

async function remove(): Promise<void> {
  const shown = row.value
  if (shown === null || stored.value.parts.length === 0 || deleteRefusal.value !== null) return
  const { records, workbook } = state
  if (records === null || records === undefined || workbook === null || workbook === undefined) return
  const deleted = await writes.write(words.splitPage.deleted, (unit) => removeSplit(unit, { records, workbook }, shown, stored.value), {
    description: words.splitPage.countsWhole,
    key: 'delete',
    failedTitle: words.splitPage.notDeleted,
  })
  if (!deleted) return
  leaving.value = true
  page.value?.leave(transactionLink(shown))
}
</script>

<template>
  <EditPage
    ref="page"
    :back="back"
    :state="pageState"
    :title="split === null ? words.splitPage.addTitle : words.splitPage.changeTitle"
    :description="row === null ? '' : words.splitPage.description(row.counterparty, dayLabel(row.date), names.account(row.account))"
    :missing="missing"
    form-id="split-row"
    :changed="changed"
    :adding="split === null"
    :loading="writes.saving('save')"
    :disabled="writes.busy.value || keptWhole !== null || unreadable || writes.refused.value"
    test-id="split"
    class="max-w-measure"
    data-testid="company-transaction-split-page"
    @save="save"
  >
    <div v-if="form !== null && row !== null && ledger !== null" class="flex flex-col gap-4" data-testid="split-form">
      <UAlert v-if="keptWhole !== null" icon="i-lucide-info" color="neutral" variant="subtle" :title="words.splitPage.keptWhole(keptWhole)" data-testid="split-claimed" />
      <UAlert
        v-else-if="unreadable"
        :icon="TONE_ICONS.warning"
        color="warning"
        variant="subtle"
        :title="plural(words.splitPage.unreadableParts(stored.unreadable), stored.unreadable)"
        :actions="[{ label: words.splitPage.openProblems, to: PROBLEMS_LINK, color: 'neutral', variant: 'outline' }]"
        data-testid="split-unreadable"
      />
      <UAlert
        v-else-if="refusedParts > 0"
        :icon="TONE_ICONS.warning"
        color="warning"
        variant="subtle"
        :title="plural(words.splitPage.replacesRefused(refusedParts), refusedParts)"
        data-testid="split-replaces-refused"
      />
      <UAlert
        v-if="deleteRefusal !== null"
        icon="i-lucide-info"
        color="neutral"
        variant="subtle"
        :title="words.splitPage.deleteOff"
        :description="deleteReason ?? ''"
        data-testid="split-delete-refused"
      />
      <SplitEditor
        v-if="!unreadable"
        v-model="form.parts"
        :whole-label="words.splitPage.payment(row.amount >= 0)"
        :whole="whole"
        :typed="typedAmount"
        :tried="tried"
        :category-error="categoryError"
        :refusal="refusal"
      >
        <template #whole>
          <MoneyText :cents="row.amount" tone="flow" />
        </template>
        <template #category="{ field }">
          <CategoryPicker v-model="field.category" :categories="ledger.workbook.categories" class="w-full" data-testid="split-part-category" />
        </template>
        <template #rest="{ cents }">
          <MoneyText :cents="cents" />
        </template>
        <template v-if="labelled" #part="{ field, place }">
          <UFormField :label="words.splitPage.labels" :error="typed.refused.value ?? false">
            <LabelsSelect
              :model-value="labelsOfField(field)"
              :labels="typed.choices.value"
              :name="words.splitPage.labelsOf(place)"
              class="w-full"
              data-testid="split-part-labels"
              @update:model-value="labelField(field, $event)"
              @create="labelField(field, typed.withTyped(labelsOfField(field), $event))"
            />
          </UFormField>
        </template>
      </SplitEditor>
      <p v-if="!unreadable" class="max-w-prose type-aside">{{ words.splitPage.sign }}</p>
    </div>
    <template #start>
      <UButton
        v-if="split !== null"
        :label="words.splitPage.delete"
        icon="i-lucide-trash-2"
        color="error"
        variant="ghost"
        :loading="writes.saving('delete')"
        :disabled="writes.busy.value || writes.refused.value || deleteRefusal !== null"
        data-testid="split-delete"
        @click="remove"
      />
    </template>
  </EditPage>
</template>
