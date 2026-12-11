<script setup lang="ts">
import { computed } from 'vue'

import { dayLabel } from '../../../../../../shared/calendar/dayLabel'
import { formatMoney } from '../../../../../../shared/money/moneyFormat'
import { countryName } from '../../../../../../shared/text/countryName'
import AppCard from '../../../../../../shared/ui/AppCard.vue'
import FactGrid from '../../../../../../shared/ui/FactGrid.vue'
import type { Fact } from '../../../../../../shared/ui/FactGrid.vue'
import type { Employee } from '../../domain/employees/employees'
import type { InvoicingTerms } from '../../../../invoicing/domain/invoiceTerms'
import type { TripFile } from '../../domain/trips/tripReading'
import TripDownloads from './TripDownloads.vue'
import { travellerLink, travellerName } from './tripsView'
import { words } from './words'

/** The travel order as it was approved, with its downloads. */
const props = defineProps<{
  file: TripFile
  employees: readonly Employee[]
  /** The company as its invoices print it, which heads the downloads. */
  company: InvoicingTerms
}>()

const facts = computed((): Fact[] => {
  const { trip } = props.file
  const none = words.order.none
  const traveller = travellerName(trip.traveller, props.employees)
  const travellerTo = travellerLink(trip.traveller, props.employees)
  return [
    { label: words.order.issued, value: dayLabel(trip.issued) },
    { label: words.order.traveller, value: traveller, ...(travellerTo === null ? {} : { links: [{ text: traveller, to: travellerTo }] }) },
    { label: words.order.role, value: trip.role || none },
    { label: words.order.destination, value: trip.destination },
    { label: words.order.country, value: countryName(trip.country) },
    { label: words.order.departs, value: dayLabel(trip.departs) },
    { label: words.order.days, value: String(trip.days) },
    { label: words.order.transport, value: words.transports[trip.transport] },
    ...(trip.car === null
      ? []
      : [
          { label: words.order.car, value: trip.car.make },
          { label: words.order.plate, value: trip.car.plate },
          { label: words.order.kmRate, value: formatMoney(trip.car.kmRate) },
        ]),
    { label: words.order.advance, value: trip.advance === null ? none : formatMoney(trip.advance) },
    { label: words.order.settleBy, value: trip.settleBy === null ? none : dayLabel(trip.settleBy) },
    ...[
      { label: words.order.task, value: trip.task, wide: true },
      { label: words.order.note, value: trip.note, wide: true },
    ].filter((sentence) => sentence.value !== ''),
  ]
})
</script>

<template>
  <AppCard :title="words.order.details" data-testid="trip-order">
    <div class="flex flex-col gap-4 px-4 pt-3 pb-4 sm:px-5">
      <FactGrid :facts="facts" text />
      <div class="flex flex-wrap items-center gap-2 border-t border-default pt-4" data-testid="trip-downloads">
        <TripDownloads :file="file" :employees="employees" :company="company" />
      </div>
    </div>
  </AppCard>
</template>
