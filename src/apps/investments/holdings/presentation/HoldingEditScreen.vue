<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import { useRoute } from 'vue-router'
import UButton from '@nuxt/ui/components/Button.vue'

import { INSTRUMENT_WRITES } from '../application/holdingWrites'
import { FUND_MIX_WRITES, replaceRows } from '../application/mixWrites'
import { fundMixChanges, fundMixFaults, fundMixTexts } from '../domain/fundMixDraft'
import type { FundMixTexts } from '../domain/fundMixDraft'
import { instrumentFaults, instrumentOfTexts, instrumentTexts, withListing } from '../domain/instrumentDraft'
import type { InstrumentTexts } from '../domain/instrumentDraft'
import { addsBenchmark, HOLDING_EDIT_ROUTE, holdingFocusOf, holdingLink, holdingSearchOf, HOLDINGS_ROUTE, instrumentNamed } from './holdingLinks'
import InstrumentFields from './InstrumentFields.vue'
import InstrumentMixRows from './InstrumentMixRows.vue'
import InstrumentSearch from './InstrumentSearch.vue'
import { instrumentErrors, words } from './words'
import { INVESTMENTS_GENERAL_ROUTE } from '../../overview/presentation/investmentLinks'
import { benchmarkChanges } from '../../performance/domain/benchmark'
import { seriesKey } from '../../prices/domain/pricesFile'
import { askAgainInBackground, fetchAddedInBackground } from '../../prices/presentation/pricesStep'
import { usePrices } from '../../prices/presentation/usePrices'
import { words as settingsWords } from '../../settings/presentation/words'
import { pickedFieldOf, pickForTransaction, useHeldTransactionPage } from '../../transactions/presentation/heldTransaction'
import { words as transactionWords } from '../../transactions/presentation/words'
import { TRANSACTIONS_ROUTE } from '../../transactions/domain/transactionLinks'
import { useInvestmentsBooks } from '../../workbook/application/investmentsStore'
import type { FundMixLine } from '../../workbook/domain/fundMix'
import type { Instrument } from '../../workbook/domain/instrument'
import { INSTRUMENT_RECORDS } from '../../workbook/domain/investmentKinds'
import type { UnitOfWork } from '../../../../shared/storage/application/repository'
import { newRecordId, recordIdOf } from '../../../../shared/storage/domain/recordId'
import { useRecordWrites } from '../../../../shared/storage/presentation/useRecordWrites'
import EditPage from '../../../../shared/ui/EditPage.vue'
import FormGrid from '../../../../shared/ui/FormGrid.vue'
import { useHeldRecord } from '../../../../shared/ui/detailsPage'
import { useEditPageForm } from '../../../../shared/ui/useEditPageForm'
import { useTried } from '../../../../shared/ui/useTried'

/**
 * Adds a holding, or edits the one `?instrument=` names: a search of the price sources that fills its fields, its facts, the source of
 * its daily closes and a fund's own mix. Added for a transaction's field, Save goes back to the transaction with the holding picked.
 * Added as the benchmark, it takes the place of the one before. `?field=` opens the edit page at a field and `?search=` searches for a
 * text as it opens.
 */
const store = useInvestmentsBooks()
const { state } = store
const writes = useRecordWrites(store)
const prices = usePrices()
const route = useRoute()
const page = useTemplateRef('page')
const text = words.instrumentForm

const book = computed(() => state.workbook?.book ?? null)
const adding = computed(() => route.path !== HOLDING_EDIT_ROUTE)
const asBenchmark = computed(() => adding.value && addsBenchmark(route.query))
const picked = computed(() => (adding.value ? pickedFieldOf(route.query) : null))
const transactionPage = useHeldTransactionPage()
const named = computed(() => (adding.value || book.value === null ? null : instrumentNamed(book.value.instruments, route.query.instrument)))

interface HoldingForm {
  texts: InstrumentTexts
  mixTexts: FundMixTexts
}

const { form, leaving, changed, pageState } = useEditPageForm({
  books: state,
  address: [adding, () => route.query.instrument],
  found: () => adding.value || named.value !== null,
  fill: (): HoldingForm => ({ texts: instrumentTexts(named.value), mixTexts: fundMixTexts(linesOf(named.value)) }),
})
/** The holding while the page shows it, held while a save or delete leaves, so its title and Delete stay until the page is gone. */
const { record: instrument } = useHeldRecord(
  () => named.value,
  () => leaving.value,
)
const back = computed(() => {
  if (picked.value !== null) return { to: transactionPage ?? TRANSACTIONS_ROUTE, label: transactionWords.page.backToTransaction }
  if (asBenchmark.value) return { to: INVESTMENTS_GENERAL_ROUTE, label: settingsWords.title }
  return instrument.value === null ? { to: HOLDINGS_ROUTE, label: words.allHoldings } : { to: holdingLink(instrument.value), label: instrument.value.name }
})
const missing = { title: words.holding, line: words.missing, icon: 'i-lucide-layers' }
const focus = computed(() => {
  const field = adding.value ? undefined : holdingFocusOf(route.query)
  return field === undefined ? undefined : `instrument-${field}`
})
const searchFor = computed(() => (adding.value ? undefined : holdingSearchOf(route.query)))

const { tried, markTried } = useTried()

/** An instrument's own mix as the file holds it. */
function linesOf(shown: Instrument | null): FundMixLine[] {
  return (book.value?.fundMixes ?? []).filter((line) => line.instrument === shown?.id)
}
const heldLines = computed(() => linesOf(instrument.value))

const others = computed(() => (book.value?.instruments ?? []).filter((other) => other.id !== instrument.value?.id))
const errors = computed(() => instrumentErrors(instrumentFaults(form.value?.texts ?? instrumentTexts(null), others.value)))
const mixFaults = computed(() => fundMixFaults(form.value?.mixTexts ?? fundMixTexts([])))

async function save(): Promise<void> {
  markTried()
  if (form.value === null) return
  const before = instrument.value
  const id = before?.id ?? recordIdOf(INSTRUMENT_RECORDS, newRecordId())
  const record = instrumentOfTexts(form.value.texts, others.value, id, before ?? { benchmark: asBenchmark.value })
  const mixes = fundMixChanges(form.value.mixTexts, heldLines.value, id)
  if (record === null || mixes === null) return
  const writeMixes = (unit: UnitOfWork): void => mixes.forEach((mix) => replaceRows(unit, FUND_MIX_WRITES, mix.held, mix.wanted))
  const unmarked = before === null && record.benchmark ? benchmarkChanges(others.value, record.id) : []
  const written =
    before === null
      ? await writes.write(
          text.added,
          (unit) => {
            const instruments = unit.of(INSTRUMENT_WRITES)
            instruments.add(record)
            unmarked.forEach((change) => instruments.change(change.before, change.after))
            writeMixes(unit)
          },
          { failedTitle: text.notAdded },
        )
      : await writes.write(
          text.saved,
          (unit) => {
            unit.of(INSTRUMENT_WRITES).change(before, record)
            writeMixes(unit)
          },
          { failedTitle: text.notSaved },
        )
  if (!written) return
  leaving.value = true
  if (record.prices !== 'manual') {
    if (before === null) fetchAddedInBackground(prices)
    else askAgainInBackground(prices, [seriesKey(record.prices, record.sourceSymbol)])
  }
  if (picked.value !== null) pickForTransaction(picked.value, record.id)
  page.value?.leave(picked.value !== null ? (transactionPage ?? TRANSACTIONS_ROUTE) : asBenchmark.value ? INVESTMENTS_GENERAL_ROUTE : holdingLink(record))
}

async function remove(): Promise<void> {
  const before = instrument.value
  if (before === null) return
  leaving.value = true
  const removed = await writes.write(
    text.deleted,
    (unit) => {
      replaceRows(unit, FUND_MIX_WRITES, heldLines.value, [])
      unit.of(INSTRUMENT_WRITES).remove(before)
    },
    { key: 'delete', failedTitle: text.notDeleted },
  )
  if (removed) page.value?.leaveTo(HOLDINGS_ROUTE)
  else leaving.value = false
}
</script>

<template>
  <EditPage
    ref="page"
    :back="back"
    :state="pageState"
    :title="instrument !== null ? text.editTitle : asBenchmark ? text.addBenchmarkTitle : text.addTitle"
    :description="instrument?.name ?? text.description"
    :missing="missing"
    form-id="instrument"
    :changed="changed"
    :adding="adding"
    :loading="writes.saving('save')"
    :disabled="writes.busy.value || writes.refused.value"
    test-id="instrument"
    :focus="focus"
    class="max-w-measure"
    data-testid="instrument-edit-page"
    @save="save"
  >
    <FormGrid v-if="book !== null && form !== null" data-testid="instrument-form">
      <InstrumentSearch :asked="searchFor" @pick="form.texts = withListing(form.texts, $event)" />
      <InstrumentFields v-model="form.texts" :errors="errors" :tried="tried" :book="book" :instrument="instrument" />
      <InstrumentMixRows v-model="form.mixTexts" :faults="mixFaults" :tried="tried" />
    </FormGrid>
    <template #start>
      <UButton
        v-if="!adding && instrument !== null"
        :label="text.delete"
        icon="i-lucide-trash-2"
        color="error"
        variant="ghost"
        :loading="writes.saving('delete')"
        :disabled="writes.busy.value || writes.refused.value"
        data-testid="instrument-delete"
        @click="remove"
      />
    </template>
  </EditPage>
</template>
