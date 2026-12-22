<script setup lang="ts">
import { computed, ref, useTemplateRef, watch } from 'vue'
import { useRoute } from 'vue-router'
import UAlert from '@nuxt/ui/components/Alert.vue'
import UButton from '@nuxt/ui/components/Button.vue'
import UFormField from '@nuxt/ui/components/FormField.vue'
import UInput from '@nuxt/ui/components/Input.vue'
import USelect from '@nuxt/ui/components/Select.vue'
import USelectMenu from '@nuxt/ui/components/SelectMenu.vue'
import UTextarea from '@nuxt/ui/components/Textarea.vue'

import { parseCivilDate, today } from '../../../../../../shared/calendar/civilDate'
import { formatMoney } from '../../../../../../shared/money/moneyFormat'
import { amountForTyping, typedAmount } from '../../../../../../shared/money/typedAmount'
import { useRecordWrites } from '../../../../../../shared/storage/presentation/useRecordWrites'
import { countryName } from '../../../../../../shared/text/countryName'
import DayField from '../../../../../../shared/ui/DayField.vue'
import EditPage from '../../../../../../shared/ui/EditPage.vue'
import FormGrid from '../../../../../../shared/ui/FormGrid.vue'
import MoneyInput from '../../../../../../shared/ui/MoneyInput.vue'
import { useEditPageForm } from '../../../../../../shared/ui/useEditPageForm'
import { TONE_ICONS } from '../../../../../../shared/ui/toneText'
import { useTried } from '../../../../../../shared/ui/useTried'
import { useBookedWorkbook } from '../../../../transactions/application/useBookedWorkbook'
import { useWorkbook } from '../../../../workbook/application/workbookStore'
import { orderDraftOf, removeTrip, saveTripOrder, tripOfOrder } from '../../application/tripWrites'
import type { TripOrderDraft } from '../../application/tripWrites'
import { hrDooWorkbook } from '../../domain/hrDooPart'
import { HOME_COUNTRY, OTHER_COUNTRIES, TRANSPORTS } from '../../domain/trips/trip'
import type { Trip } from '../../domain/trips/trip'
import { nextTripNumber, tripDefaults } from '../../domain/trips/tripDefaults'
import type { TripFile } from '../../domain/trips/tripReading'
import { ruleValue } from '../../ruleset/ruleset'
import { employeeName } from '../salaries/salariesView'
import { COMPANY_TRIP_NEW_ROUTE, TRIPS_ROUTE, tripFileNamed, tripLink } from './tripLinks'
import { draftAmount, fieldsValid, typingAmount } from './tripsView'
import { words } from './words'

/**
 * Adds a travel order, which starts from the traveller's last order with the next number of its issue year, or edits the order of
 * the one `?trip=` names, whose settlement, legs and costs stay as they are. Delete takes its legs and costs with it in one write,
 * which one Undo puts back.
 */
const store = useWorkbook()
const { state } = store
const booked = useBookedWorkbook()
const writes = useRecordWrites(store)
const route = useRoute()
const page = useTemplateRef('page')
const { tried, markTried } = useTried()

const workbook = computed(() => (booked.value === null ? null : hrDooWorkbook(booked.value)))
const trips = computed(() => (workbook.value?.trips ?? []).map((file) => file.trip))
const employees = computed(() => workbook.value?.employees ?? [])

const adding = computed(() => route.path === COMPANY_TRIP_NEW_ROUTE)

const BLANK: TripOrderDraft = {
  number: '',
  issued: '',
  traveller: '',
  role: '',
  destination: '',
  country: HOME_COUNTRY,
  task: '',
  departs: '',
  days: '1',
  transport: 'private-car',
  car: '',
  plate: '',
  kmRate: '',
  advance: '',
  settleBy: '',
  note: '',
}

type OrderFields = { -readonly [Field in keyof TripOrderDraft]: string }

/** What a new order of the traveller starts with, taken from their last order on the day of issue. */
function travellerStart(traveller: string, issuedOn: string): Pick<OrderFields, 'role' | 'country' | 'transport' | 'car' | 'plate' | 'kmRate'> {
  const issued = parseCivilDate(issuedOn) ?? today()
  const defaults = tripDefaults(traveller, issued, trips.value, ruleValue)
  const rate = defaults.kmRateCap ?? defaults.car?.kmRate ?? null
  return {
    role: defaults.role,
    country: defaults.country,
    transport: defaults.transport,
    car: defaults.car?.make ?? '',
    plate: defaults.car?.plate ?? '',
    kmRate: rate === null ? '' : amountForTyping(rate),
  }
}

/** The order's fields, or a new order's start, taken from its traveller's last order. */
function fillOrder(shown: TripFile | null): OrderFields {
  if (shown !== null) {
    const draft = orderDraftOf(shown.trip)
    return { ...draft, kmRate: typingAmount(draft.kmRate), advance: typingAmount(draft.advance) }
  }
  const day = today()
  const order = { ...BLANK, issued: day, departs: day, number: nextTripNumber(day, trips.value), traveller: workbook.value?.director?.slug ?? employees.value[0]?.slug ?? '' }
  return order.traveller === '' ? order : { ...order, ...travellerStart(order.traveller, order.issued) }
}

const address = [adding, () => route.query.trip]
const {
  record: editing,
  form,
  leaving,
  changed,
  pageState,
} = useEditPageForm({
  books: state,
  address,
  adding: () => adding.value,
  named: () => (adding.value ? null : tripFileNamed(workbook.value?.trips ?? [], route.query.trip)),
  fill: fillOrder,
})
/** The form as typed, or a blank order before the page has filled it. */
const fields = computed((): OrderFields => form.value ?? { ...BLANK })
/** Whether the person typed a number of their own, which a new issue day then leaves alone. */
const numberTyped = ref(!adding.value)
watch(address, () => (numberTyped.value = !adding.value))

/** The traveller, whose last order a new order starts from once picked. */
const traveller = computed({
  get: () => fields.value.traveller,
  set: (slug: string) => {
    const shown = form.value
    if (shown === null) return
    shown.traveller = slug
    if (adding.value) Object.assign(shown, travellerStart(slug, shown.issued))
  },
})

watch(
  () => fields.value.issued,
  (issued) => {
    const day = parseCivilDate(issued)
    if (day !== null && !numberTyped.value && form.value !== null) form.value.number = nextTripNumber(day, trips.value)
  },
)

const back = computed(() =>
  adding.value || editing.value === null ? { to: TRIPS_ROUTE, label: words.trip.allOrders } : { to: tripLink(editing.value.trip.id), label: words.trip.title(editing.value.trip.number) },
)
const missing = { title: words.order.title, line: words.trip.missing, description: words.trip.missingHelp, icon: 'i-lucide-plane' }

const travellerItems = computed(() => employees.value.map((employee) => ({ label: employeeName(employee), value: employee.slug })))
const transportItems = TRANSPORTS.map((transport): { label: string; value: string } => ({ label: words.transports[transport], value: transport }))

/** Croatia and every country the foreign per-diem table lists on the day of issue, by name. */
const countryItems = computed(() => {
  const day = parseCivilDate(fields.value.issued) ?? today()
  const listed = ruleValue('hr.pit.foreign-per-diem', day)
    .value.perDiems.rows.map((row) => row.country.text)
    .filter((code) => code !== OTHER_COUNTRIES && code !== HOME_COUNTRY)
  const codes = [...new Set([...listed, ...(fields.value.country === HOME_COUNTRY ? [] : [fields.value.country])])]
  const abroad = codes.map((code) => ({ label: countryName(code), value: code })).sort((first, second) => first.label.localeCompare(second.label))
  return [{ label: countryName(HOME_COUNTRY), value: HOME_COUNTRY }, ...abroad]
})

const byPrivateCar = computed(() => fields.value.transport === 'private-car')

const kmRateCap = computed(() => {
  const day = parseCivilDate(fields.value.issued) ?? today()
  return tripDefaults(fields.value.traveller, day, trips.value, ruleValue).kmRateCap
})

const kmRateAbove = computed(() => {
  const rate = typedAmount(fields.value.kmRate)
  return kmRateCap.value !== null && rate !== null && rate > kmRateCap.value
})

/** The tax-free rate under the field, in the warning tone once the typed rate is above it. */
const kmRateHint = computed(() => {
  const cap = kmRateCap.value
  if (cap === null) return {}
  return kmRateAbove.value ? { help: words.orderPage.kmRateAbove(formatMoney(cap)), ui: { help: 'text-warning' } } : { help: words.orderPage.kmRateHelp(formatMoney(cap)) }
})

const draft = computed((): TripOrderDraft => {
  const typed = fields.value
  return {
    ...typed,
    country: typed.country === HOME_COUNTRY ? '' : typed.country,
    car: byPrivateCar.value ? typed.car : '',
    plate: byPrivateCar.value ? typed.plate : '',
    kmRate: byPrivateCar.value ? draftAmount(typed.kmRate) : '',
    advance: draftAmount(typed.advance),
  }
})

const errors = computed(() => {
  const typed = fields.value
  return {
    number: typed.number.trim() === '' ? words.edit.required : null,
    issued: parseCivilDate(typed.issued) === null ? words.edit.notADay : null,
    traveller: typed.traveller === '' ? words.edit.required : null,
    destination: typed.destination.trim() === '' ? words.edit.required : null,
    departs: parseCivilDate(typed.departs) === null ? words.edit.notADay : null,
    kmRate: byPrivateCar.value && typedAmount(typed.kmRate) === null ? words.edit.notAnAmount : null,
    advance: typed.advance.trim() !== '' && typedAmount(typed.advance) === null ? words.edit.notAnAmount : null,
  }
})

const refusal = computed(() => {
  const made = tripOfOrder(draft.value, editing.value?.trip ?? null)
  return 'refused' in made ? made.refused : null
})

const valid = computed(() => fieldsValid(errors.value) && refusal.value === null)

async function save(): Promise<void> {
  markTried()
  if (!valid.value) return
  const before = editing.value?.trip ?? null
  const saved: { trip: Trip | null } = { trip: null }
  leaving.value = true
  const written = await writes.write(
    before === null ? words.orderPage.added : words.orderPage.changed,
    (unit) => {
      saved.trip = saveTripOrder(unit, draft.value, before)
    },
    { failedTitle: before === null ? words.orderPage.notAdded : words.orderPage.notChanged },
  )
  if (!written || saved.trip === null) {
    leaving.value = false
    return
  }
  // A new order opens its page in place of the add page, where its legs and costs are added next.
  if (before === null) page.value?.leaveTo(tripLink(saved.trip.id))
  else page.value?.leave(tripLink(saved.trip.id))
}

async function remove(): Promise<void> {
  const before = editing.value
  if (before === null) return
  leaving.value = true
  const removed = await writes.write(words.orderPage.deleted, (unit) => removeTrip(unit, before), { key: 'delete', failedTitle: words.orderPage.notDeleted })
  if (removed) page.value?.leaveTo(TRIPS_ROUTE)
  else leaving.value = false
}
</script>

<template>
  <EditPage
    ref="page"
    :back="back"
    :state="pageState"
    :title="adding ? words.orderPage.addTitle : words.orderPage.editTitle"
    :description="adding ? words.orderPage.addDescription : editing === null ? '' : words.trip.title(editing.trip.number)"
    :missing="missing"
    form-id="trip-order-form"
    :changed="changed"
    :adding="adding"
    :loading="writes.saving('save')"
    :disabled="writes.busy.value || writes.refused.value"
    test-id="trip-order"
    class="max-w-measure"
    data-testid="trip-order-edit-page"
    @save="save"
  >
    <FormGrid v-if="form !== null" data-testid="trip-order-form">
      <UFormField :label="words.orderPage.traveller" :error="(tried && errors.traveller) || false">
        <USelect v-model="traveller" :items="travellerItems" class="w-full" data-testid="trip-traveller" />
      </UFormField>
      <UFormField :label="words.orderPage.role">
        <UInput v-model="fields.role" class="w-full" />
      </UFormField>
      <UFormField :label="words.orderPage.issued" :error="(tried && errors.issued) || false">
        <DayField v-model="fields.issued" class="w-full" />
      </UFormField>
      <UFormField :label="words.orderPage.number" :error="(tried && errors.number) || false">
        <UInput v-model="fields.number" class="w-full" data-testid="trip-number" @input="numberTyped = true" />
      </UFormField>
      <UFormField :label="words.orderPage.destination" :error="(tried && errors.destination) || false">
        <UInput v-model="fields.destination" class="w-full" data-testid="trip-destination" />
      </UFormField>
      <UFormField :label="words.orderPage.country">
        <USelectMenu v-model="fields.country" :items="countryItems" value-key="value" class="w-full" data-testid="trip-country" />
      </UFormField>
      <UFormField :label="words.orderPage.task" class="sm:col-span-2">
        <UInput v-model="fields.task" class="w-full" />
      </UFormField>
      <UFormField :label="words.orderPage.departs" :error="(tried && errors.departs) || false">
        <DayField v-model="fields.departs" class="w-full" />
      </UFormField>
      <UFormField :label="words.orderPage.days">
        <UInput v-model="fields.days" inputmode="numeric" class="w-full" />
      </UFormField>
      <UFormField :label="words.orderPage.transport">
        <USelect v-model="fields.transport" :items="transportItems" class="w-full" data-testid="trip-transport" />
      </UFormField>
      <template v-if="byPrivateCar">
        <UFormField :label="words.orderPage.car">
          <UInput v-model="fields.car" class="w-full" />
        </UFormField>
        <UFormField :label="words.orderPage.plate">
          <UInput v-model="fields.plate" class="w-full" />
        </UFormField>
        <UFormField :label="words.orderPage.kmRate" :error="(tried && errors.kmRate) || false" v-bind="kmRateHint" data-testid="trip-km-rate">
          <MoneyInput v-model="fields.kmRate" class="w-full" />
        </UFormField>
      </template>
      <UFormField :label="words.orderPage.advance" :error="(tried && errors.advance) || false">
        <MoneyInput v-model="fields.advance" class="w-full" />
      </UFormField>
      <UFormField :label="words.orderPage.settleBy">
        <DayField v-model="fields.settleBy" class="w-full" />
      </UFormField>
      <UFormField :label="words.orderPage.note" class="sm:col-span-2">
        <UTextarea v-model="fields.note" :rows="2" autoresize class="w-full" />
      </UFormField>
      <UAlert v-if="tried && fieldsValid(errors) && refusal" :icon="TONE_ICONS.error" color="error" variant="subtle" :description="refusal" class="sm:col-span-2" data-testid="trip-order-refusal" />
    </FormGrid>
    <template #start>
      <UButton
        v-if="!adding && editing !== null"
        :label="words.edit.delete"
        icon="i-lucide-trash-2"
        color="error"
        variant="ghost"
        :loading="writes.saving('delete')"
        :disabled="writes.busy.value || writes.refused.value"
        data-testid="trip-order-delete"
        @click="remove"
      />
    </template>
  </EditPage>
</template>
