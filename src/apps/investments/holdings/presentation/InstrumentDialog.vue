<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import UButton from '@nuxt/ui/components/Button.vue'

import { INSTRUMENT_WRITES } from '../application/holdingWrites'
import { FUND_MIX_WRITES, replaceRows } from '../application/mixWrites'
import { benchmarkChanges } from '../../performance/domain/benchmark'
import { askAgainInBackground, fetchAddedInBackground } from '../../prices/presentation/pricesStep'
import { seriesKey } from '../../prices/domain/pricesFile'
import { usePrices } from '../../prices/presentation/usePrices'
import { useInvestmentsBooks } from '../../workbook/application/investmentsStore'
import InstrumentFields from './InstrumentFields.vue'
import InstrumentMixRows from './InstrumentMixRows.vue'
import InstrumentSearch from './InstrumentSearch.vue'
import type { InstrumentFocus } from './instrumentForm'
import { fundMixChanges, fundMixFaults, fundMixTexts } from '../domain/fundMixDraft'
import type { FundMixTexts } from '../domain/fundMixDraft'
import { instrumentFaults, instrumentOfTexts, instrumentTexts, withListing } from '../domain/instrumentDraft'
import type { InstrumentTexts } from '../domain/instrumentDraft'
import type { Instrument } from '../../workbook/domain/instrument'
import type { InvestmentBook } from '../../workbook/domain/investmentBook'
import { INSTRUMENT_RECORDS } from '../../workbook/domain/investmentKinds'
import { instrumentErrors, words } from './words'
import type { UnitOfWork } from '../../../../shared/storage/application/repository'
import { newRecordId, recordIdOf } from '../../../../shared/storage/domain/recordId'
import { useRecordWrites } from '../../../../shared/storage/presentation/useRecordWrites'
import AppDialog from '../../../../shared/ui/AppDialog.vue'
import FormGrid from '../../../../shared/ui/FormGrid.vue'
import { useTried } from '../../../../shared/ui/useTried'

/** A holding's facts and the source of its daily closes, added or changed. Saving says which instrument it wrote. */
const open = defineModel<boolean>('open', { required: true })

const props = withDefaults(
  defineProps<{
    /** The instrument to change, or null to add one. */
    instrument: Instrument | null
    book: InvestmentBook
    /** Adds the new instrument as the benchmark, in place of the one before it. */
    asBenchmark?: boolean
    /** The field the dialog opens at, for a Change about that field. Otherwise it opens at the top. */
    focus?: InstrumentFocus | undefined
    /** What the search of the price sources asks for as the dialog opens, such as the holding's ISIN when its price is missing. */
    searchFor?: string | undefined
  }>(),
  { asBenchmark: false },
)

const emit = defineEmits<{
  saved: [instrument: Instrument]
}>()

const store = useInvestmentsBooks()
const writes = useRecordWrites(store)
const prices = usePrices()
const text = words.instrumentDialog

const texts = ref<InstrumentTexts>(instrumentTexts(null))
const mixTexts = ref<FundMixTexts>(fundMixTexts([]))
const { tried, markTried } = useTried(open)

/** The instrument's own mix as the file holds it. */
const heldLines = computed(() => props.book.fundMixes.filter((line) => line.instrument === props.instrument?.id))

watch(
  open,
  (opened) => {
    if (!opened) return
    texts.value = instrumentTexts(props.instrument)
    mixTexts.value = fundMixTexts(heldLines.value)
  },
  { immediate: true },
)

const others = computed(() => props.book.instruments.filter((other) => other.id !== props.instrument?.id))
const errors = computed(() => instrumentErrors(instrumentFaults(texts.value, others.value)))
const mixFaults = computed(() => fundMixFaults(mixTexts.value))

async function save(): Promise<void> {
  markTried()
  const before = props.instrument
  const id = before?.id ?? recordIdOf(INSTRUMENT_RECORDS, newRecordId())
  const record = instrumentOfTexts(texts.value, others.value, id, before ?? { benchmark: props.asBenchmark })
  const mixes = fundMixChanges(mixTexts.value, heldLines.value, id)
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
  if (record.prices !== 'manual') {
    if (before === null) fetchAddedInBackground(prices)
    else askAgainInBackground(prices, [seriesKey(record.prices, record.sourceSymbol)])
  }
  emit('saved', record)
  open.value = false
}

async function remove(): Promise<void> {
  const before = props.instrument
  if (before === null) return
  const removed = await writes.write(
    text.deleted,
    (unit) => {
      replaceRows(unit, FUND_MIX_WRITES, heldLines.value, [])
      unit.of(INSTRUMENT_WRITES).remove(before)
    },
    { key: 'delete', failedTitle: text.notDeleted },
  )
  if (removed) open.value = false
}
</script>

<template>
  <AppDialog
    v-model:open="open"
    changes
    :title="instrument !== null ? text.changeTitle : asBenchmark ? text.addBenchmarkTitle : text.addTitle"
    :description="text.description"
    width="2xl"
    :focus="focus === undefined ? undefined : `instrument-${focus}`"
  >
    <FormGrid id="instrument" as="form" data-testid="instrument-form" @submit.prevent="save">
      <InstrumentSearch :asked="searchFor" @pick="texts = withListing(texts, $event)" />
      <InstrumentFields v-model="texts" :errors="errors" :tried="tried" :book="book" :instrument="instrument" />
      <InstrumentMixRows v-model="mixTexts" :faults="mixFaults" :tried="tried" />
    </FormGrid>
    <template #start>
      <UButton
        v-if="instrument !== null"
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
    <template #end>
      <UButton :label="text.cancel" color="neutral" variant="ghost" @click="open = false" />
      <UButton
        type="submit"
        form="instrument"
        :label="instrument !== null ? text.save : asBenchmark ? text.addBenchmark : text.add"
        :icon="instrument === null ? 'i-lucide-plus' : 'i-lucide-save'"
        :loading="writes.saving('save')"
        :disabled="writes.busy.value || writes.refused.value"
        data-testid="instrument-save"
      />
    </template>
  </AppDialog>
</template>
