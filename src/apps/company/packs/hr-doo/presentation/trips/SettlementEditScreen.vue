<script setup lang="ts">
import { computed, reactive, ref, useTemplateRef, watch } from 'vue'
import { useRoute } from 'vue-router'
import UAlert from '@nuxt/ui/components/Alert.vue'
import UFormField from '@nuxt/ui/components/FormField.vue'
import UInput from '@nuxt/ui/components/Input.vue'
import USelect from '@nuxt/ui/components/Select.vue'
import UTextarea from '@nuxt/ui/components/Textarea.vue'

import { useRecordWrites } from '../../../../../../shared/storage/presentation/useRecordWrites'
import DayField from '../../../../../../shared/ui/DayField.vue'
import EditPage from '../../../../../../shared/ui/EditPage.vue'
import FormGrid from '../../../../../../shared/ui/FormGrid.vue'
import { detailsStateOf } from '../../../../../../shared/ui/detailsPage'
import { TONE_ICONS } from '../../../../../../shared/ui/toneText'
import { useTried } from '../../../../../../shared/ui/useTried'
import { useBookedWorkbook } from '../../../../transactions/application/useBookedWorkbook'
import { useWorkbook } from '../../../../workbook/application/workbookStore'
import { settleTrip, settlementDraftOf, tripOfSettlement } from '../../application/tripWrites'
import type { TripSettlementDraft } from '../../application/tripWrites'
import { hrDooWorkbook } from '../../domain/hrDooPart'
import { perDiemLineCount } from '../../domain/trips/perDiems'
import { HOME_COUNTRY } from '../../domain/trips/trip'
import { ruleValue } from '../../ruleset/ruleset'
import { SETTLEMENT_TAB, TRIPS_ROUTE, tripFileNamed, tripLink } from './tripLinks'
import { dayProblem, fieldsValid, momentForInput, momentProblem, wholeProblem } from './tripsView'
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

const file = computed(() => (booked.value === null ? null : tripFileNamed(hrDooWorkbook(booked.value).trips, route.query.trip)))
const trip = computed(() => file.value?.trip ?? null)

type Fields = { -readonly [Field in Exclude<keyof TripSettlementDraft, 'meals'>]: string }

const fields = reactive<Fields>({ left: '', returned: '', borderOut: '', borderIn: '', odometerStart: '', odometerEnd: '', report: '', settledOn: '' })
const meals = ref<number[]>([])
/** The fields and meals as the page filled them, which tells what was changed since. Null until the page has filled them. */
const filled = ref<string | null>(null)
/** Holds the page while its save leaves, so leaving asks nothing. */
const leaving = ref(false)

const abroad = computed(() => trip.value !== null && trip.value.country !== HOME_COUNTRY)
const byAir = computed(() => trip.value?.transport === 'plane')
const byPrivateCar = computed(() => trip.value?.transport === 'private-car')

/** The settlement without the meals, whose lines the times set. */
const timed = computed((): TripSettlementDraft => ({
  ...fields,
  borderOut: abroad.value ? fields.borderOut : '',
  borderIn: abroad.value ? fields.borderIn : '',
  odometerStart: byPrivateCar.value ? fields.odometerStart : '',
  odometerEnd: byPrivateCar.value ? fields.odometerEnd : '',
  meals: '',
}))

const lines = computed(() => {
  if (trip.value === null) return 0
  const made = tripOfSettlement(trip.value, timed.value)
  return 'made' in made ? (perDiemLineCount(made.made, ruleValue) ?? 0) : 0
})

/** Fills the fields once the books are read, and again for another address, never over what the person typed. */
function fill(): void {
  const shown = trip.value
  if (shown === null) return
  const draft = settlementDraftOf(shown)
  Object.assign(fields, {
    ...draft,
    left: momentForInput(draft.left),
    returned: momentForInput(draft.returned),
    borderOut: momentForInput(draft.borderOut),
    borderIn: momentForInput(draft.borderIn),
  })
  meals.value = Array.from({ length: lines.value }, (_, index) => shown.meals[index] ?? 0)
  filled.value = typedNow()
}
watch(
  () => route.query.trip,
  () => {
    filled.value = null
    fill()
  },
)
watch(
  () => trip.value !== null,
  () => {
    if (filled.value === null) fill()
  },
)
fill()

function typedNow(): string {
  return JSON.stringify({ fields, meals: meals.value })
}

const mealItems = words.settlementPage.mealCounts.map((label, count) => ({ label, value: count }))

watch(lines, (count) => {
  meals.value = Array.from({ length: count }, (_, index) => meals.value[index] ?? 0)
})

const draft = computed((): TripSettlementDraft => {
  const counts = Array.from({ length: lines.value }, (_, index) => meals.value[index] ?? 0)
  return { ...timed.value, meals: counts.some((count) => count > 0) ? counts.join(', ') : '' }
})

const errors = computed(() => ({
  left: momentProblem(fields.left),
  returned: momentProblem(fields.returned),
  borderOut: abroad.value ? momentProblem(fields.borderOut) : null,
  borderIn: abroad.value ? momentProblem(fields.borderIn) : null,
  odometerStart: byPrivateCar.value ? wholeProblem(fields.odometerStart, 0, false) : null,
  odometerEnd: byPrivateCar.value ? wholeProblem(fields.odometerEnd, 0, false) : null,
  settledOn: dayProblem(fields.settledOn, false),
}))

const refusal = computed(() => {
  if (trip.value === null) return null
  const made = tripOfSettlement(trip.value, draft.value)
  return 'refused' in made ? made.refused : null
})

const changed = computed(() => filled.value !== null && !leaving.value && typedNow() !== filled.value)
const pageState = computed(() => detailsStateOf(state, filled.value !== null && trip.value !== null))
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
    <FormGrid v-if="filled !== null" data-testid="trip-settlement-form">
      <p class="type-aside sm:col-span-2">{{ words.settlementPage.timesHelp }}</p>
      <UFormField :label="words.settlementPage.left" :error="(tried && errors.left) || false">
        <UInput v-model="fields.left" type="datetime-local" class="w-full" data-testid="trip-left" />
      </UFormField>
      <UFormField :label="words.settlementPage.returned" :error="(tried && errors.returned) || false">
        <UInput v-model="fields.returned" type="datetime-local" class="w-full" data-testid="trip-returned" />
      </UFormField>
      <template v-if="abroad">
        <UFormField :label="byAir ? words.settlementPage.takeOff : words.settlementPage.borderOut" :error="(tried && errors.borderOut) || false">
          <UInput v-model="fields.borderOut" type="datetime-local" class="w-full" />
        </UFormField>
        <UFormField :label="byAir ? words.settlementPage.landing : words.settlementPage.borderIn" :error="(tried && errors.borderIn) || false">
          <UInput v-model="fields.borderIn" type="datetime-local" class="w-full" />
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
        <USelect v-model="meals[line - 1]" :items="mealItems" class="w-full" />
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
