<script setup lang="ts">
import { computed, useTemplateRef, watch } from 'vue'
import { useRoute } from 'vue-router'
import UAlert from '@nuxt/ui/components/Alert.vue'
import UFormField from '@nuxt/ui/components/FormField.vue'
import UInput from '@nuxt/ui/components/Input.vue'
import USelect from '@nuxt/ui/components/Select.vue'
import UTextarea from '@nuxt/ui/components/Textarea.vue'

import { useRecordWrites } from '../../../../../../shared/storage/presentation/useRecordWrites'
import DayField from '../../../../../../shared/ui/DayField.vue'
import DayTimeField from '../../../../../../shared/ui/DayTimeField.vue'
import EditPage from '../../../../../../shared/ui/EditPage.vue'
import FormGrid from '../../../../../../shared/ui/FormGrid.vue'
import { useEditPageForm } from '../../../../../../shared/ui/useEditPageForm'
import { TONE_ICONS } from '../../../../../../shared/ui/toneText'
import { useTried } from '../../../../../../shared/ui/useTried'
import { useBookedWorkbook } from '../../../../transactions/application/useBookedWorkbook'
import { useWorkbook } from '../../../../workbook/application/workbookStore'
import { settleTrip, settlementDraftOf, tripOfSettlement } from '../../application/tripWrites'
import type { TripSettlementDraft } from '../../application/tripWrites'
import { hrDooWorkbook } from '../../domain/hrDooPart'
import { perDiemLineCount } from '../../domain/trips/perDiems'
import { HOME_COUNTRY } from '../../domain/trips/trip'
import type { Trip } from '../../domain/trips/trip'
import { ruleValue } from '../../ruleset/ruleset'
import { SETTLEMENT_TAB, TRIPS_ROUTE, tripFileNamed, tripLink } from './tripLinks'
import { dayProblem, fieldsValid, momentProblem, wholeProblem } from './tripsView'
import { words } from './words'

/**
 * The settlement of the travel order `?trip=` names: the times, the odometer of a private car, the meals per line of the per-diem
 * table and the report, saved in one write with Undo.
 */
const store = useWorkbook()
const { state } = store
const booked = useBookedWorkbook()
const writes = useRecordWrites(store)
const route = useRoute()
const page = useTemplateRef('page')
const { tried, markTried } = useTried()

type Fields = { -readonly [Field in Exclude<keyof TripSettlementDraft, 'meals'>]: string }

/** The settlement as typed: its times, odometer, report and day, and the meals per line of the per-diem table. */
interface SettlementForm {
  fields: Fields
  meals: number[]
}

const BLANK: Fields = { left: '', returned: '', borderOut: '', borderIn: '', odometerStart: '', odometerEnd: '', report: '', settledOn: '' }

/** The settlement without the meals, whose lines the times set. */
function timedOf(trip: Trip, fields: Fields): TripSettlementDraft {
  const abroad = trip.country !== HOME_COUNTRY
  const byPrivateCar = trip.transport === 'private-car'
  return {
    ...fields,
    borderOut: abroad ? fields.borderOut : '',
    borderIn: abroad ? fields.borderIn : '',
    odometerStart: byPrivateCar ? fields.odometerStart : '',
    odometerEnd: byPrivateCar ? fields.odometerEnd : '',
    meals: '',
  }
}

/** How many lines of the per-diem table the times give, each of which takes its meals. */
function mealLines(trip: Trip, fields: Fields): number {
  const made = tripOfSettlement(trip, timedOf(trip, fields))
  return 'made' in made ? (perDiemLineCount(made.made, ruleValue) ?? 0) : 0
}

const {
  record: trip,
  form,
  leaving,
  changed,
  pageState,
} = useEditPageForm({
  books: state,
  address: [() => route.query.trip],
  adding: () => false,
  named: () => (booked.value === null ? null : (tripFileNamed(hrDooWorkbook(booked.value).trips, route.query.trip)?.trip ?? null)),
  fill: (shown): SettlementForm => {
    const settled = shown!
    const { meals: _meals, ...fields } = settlementDraftOf(settled)
    return { fields, meals: Array.from({ length: mealLines(settled, fields) }, (_, index) => settled.meals[index] ?? 0) }
  },
})
/** The fields as typed, or blank ones before the page has filled them. */
const fields = computed(() => form.value?.fields ?? BLANK)

const abroad = computed(() => trip.value !== null && trip.value.country !== HOME_COUNTRY)
const byAir = computed(() => trip.value?.transport === 'plane')
const byPrivateCar = computed(() => trip.value?.transport === 'private-car')
const timed = computed(() => (trip.value === null ? { ...fields.value, meals: '' } : timedOf(trip.value, fields.value)))
const lines = computed(() => (trip.value === null ? 0 : mealLines(trip.value, fields.value)))

const mealItems = words.settlementPage.mealCounts.map((label, count) => ({ label, value: count }))

watch(lines, (count) => {
  const shown = form.value
  if (shown !== null && shown.meals.length !== count) shown.meals = Array.from({ length: count }, (_, index) => shown.meals[index] ?? 0)
})

const draft = computed((): TripSettlementDraft => {
  const counts = Array.from({ length: lines.value }, (_, index) => form.value?.meals[index] ?? 0)
  return { ...timed.value, meals: counts.some((count) => count > 0) ? counts.join(', ') : '' }
})

const errors = computed(() => {
  const typed = fields.value
  return {
    left: momentProblem(typed.left),
    returned: momentProblem(typed.returned),
    borderOut: abroad.value ? momentProblem(typed.borderOut) : null,
    borderIn: abroad.value ? momentProblem(typed.borderIn) : null,
    odometerStart: byPrivateCar.value ? wholeProblem(typed.odometerStart, 0, false) : null,
    odometerEnd: byPrivateCar.value ? wholeProblem(typed.odometerEnd, 0, false) : null,
    settledOn: dayProblem(typed.settledOn, false),
  }
})

const refusal = computed(() => {
  if (trip.value === null) return null
  const made = tripOfSettlement(trip.value, draft.value)
  return 'refused' in made ? made.refused : null
})

const back = computed(() => (trip.value === null ? { to: TRIPS_ROUTE, label: words.trip.allOrders } : { to: tripLink(trip.value.id, SETTLEMENT_TAB), label: words.trip.title(trip.value.number) }))
const missing = { title: words.order.title, line: words.trip.missing, description: words.trip.missingHelp, icon: 'i-lucide-plane' }

async function save(): Promise<void> {
  markTried()
  const before = trip.value
  if (before === null || !fieldsValid(errors.value) || refusal.value !== null) return
  leaving.value = true
  const written = await writes.write(words.settlementPage.saved, (unit) => settleTrip(unit, before, draft.value), { failedTitle: words.settlementPage.notSaved })
  if (written) page.value?.leave(tripLink(before.id, SETTLEMENT_TAB))
  else leaving.value = false
}
</script>

<template>
  <EditPage
    ref="page"
    :back="back"
    :state="pageState"
    :title="words.settlementPage.editTitle"
    :description="trip === null ? '' : words.trip.title(trip.number)"
    :missing="missing"
    form-id="trip-settlement-form"
    :changed="changed"
    :adding="false"
    :loading="writes.saving('save')"
    :disabled="writes.busy.value || writes.refused.value"
    test-id="trip-settlement"
    class="max-w-measure"
    data-testid="trip-settlement-edit-page"
    @save="save"
  >
    <FormGrid v-if="form !== null" data-testid="trip-settlement-form">
      <p class="type-aside sm:col-span-2">{{ words.settlementPage.timesHelp }}</p>
      <UFormField :label="words.settlementPage.left" :error="(tried && errors.left) || false">
        <DayTimeField v-model="fields.left" class="w-full" data-testid="trip-left" />
      </UFormField>
      <UFormField :label="words.settlementPage.returned" :error="(tried && errors.returned) || false">
        <DayTimeField v-model="fields.returned" class="w-full" data-testid="trip-returned" />
      </UFormField>
      <template v-if="abroad">
        <UFormField :label="byAir ? words.settlementPage.takeOff : words.settlementPage.borderOut" :error="(tried && errors.borderOut) || false">
          <DayTimeField v-model="fields.borderOut" class="w-full" data-testid="trip-border-out" />
        </UFormField>
        <UFormField :label="byAir ? words.settlementPage.landing : words.settlementPage.borderIn" :error="(tried && errors.borderIn) || false">
          <DayTimeField v-model="fields.borderIn" class="w-full" data-testid="trip-border-in" />
        </UFormField>
      </template>
      <template v-if="byPrivateCar">
        <UFormField :label="words.settlementPage.odometerStart" :error="(tried && errors.odometerStart) || false">
          <UInput v-model="fields.odometerStart" inputmode="numeric" class="w-full" />
        </UFormField>
        <UFormField :label="words.settlementPage.odometerEnd" :error="(tried && errors.odometerEnd) || false">
          <UInput v-model="fields.odometerEnd" inputmode="numeric" class="w-full" />
        </UFormField>
      </template>
      <p class="type-aside sm:col-span-2" data-testid="trip-meals">{{ lines === 0 ? words.settlementPage.mealsNeedTimes : words.settlementPage.meals }}</p>
      <UFormField v-for="line in lines" :key="line" :label="words.settlementPage.mealsOn(line)">
        <USelect v-model="form.meals[line - 1]" :items="mealItems" class="w-full" />
      </UFormField>
      <UFormField :label="words.settlementPage.report" class="sm:col-span-2">
        <UTextarea v-model="fields.report" :rows="3" autoresize class="w-full" data-testid="trip-report" />
      </UFormField>
      <UFormField :label="words.settlementPage.settledOn" :help="words.settlementPage.settledHelp" :error="(tried && errors.settledOn) || false">
        <DayField v-model="fields.settledOn" class="w-full" />
      </UFormField>
      <UAlert
        v-if="tried && fieldsValid(errors) && refusal"
        :icon="TONE_ICONS.error"
        color="error"
        variant="subtle"
        :description="refusal"
        class="sm:col-span-2"
        data-testid="trip-settlement-refusal"
      />
    </FormGrid>
  </EditPage>
</template>
