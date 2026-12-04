<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import UAlert from '@nuxt/ui/components/Alert.vue'
import UButton from '@nuxt/ui/components/Button.vue'

import DetailsPage from '../../../../../../shared/ui/DetailsPage.vue'
import PageTabs from '../../../../../../shared/ui/PageTabs.vue'
import type { PageTab } from '../../../../../../shared/ui/PageTabs.vue'
import { detailsStateOf } from '../../../../../../shared/ui/detailsPage'
import { TONE_ICONS } from '../../../../../../shared/ui/toneText'
import { useBookedWorkbook } from '../../../../transactions/application/useBookedWorkbook'
import { useWorkbook } from '../../../../workbook/application/workbookStore'
import { hrDooWorkbook } from '../../domain/hrDooPart'
import TripOrderPanel from './TripOrderPanel.vue'
import TripSettlementPanel from './TripSettlementPanel.vue'
import { SETTLEMENT_TAB, TRIPS_ROUTE, editTripLink, tripFileNamed } from './tripLinks'
import { destinationText, travellerName, tripDates, tripWarningTexts } from './tripsView'
import { words } from './words'

/**
 * One travel order: its warnings, then the order as approved with its downloads, and the settlement with its per diems, what it
 * pays, its bank rows, legs and costs. Edit opens the order's edit page, and the settlement's Change opens its own.
 */
const { state } = useWorkbook()
const booked = useBookedWorkbook()
const route = useRoute()

const workbook = computed(() => (booked.value === null ? null : hrDooWorkbook(booked.value)))
const employees = computed(() => workbook.value?.employees ?? [])
const file = computed(() => tripFileNamed(workbook.value?.trips ?? [], route.query.trip))

const pageState = computed(() => detailsStateOf(state, file.value !== null))
const back = { to: TRIPS_ROUTE, label: words.trip.allOrders }
const missing = { title: words.order.title, line: words.trip.missing, description: words.trip.missingHelp, icon: 'i-lucide-plane' }

const tabs: readonly PageTab[] = [
  { value: 'order', label: words.trip.order, icon: 'i-lucide-file-text' },
  { value: SETTLEMENT_TAB, label: words.trip.settlement, icon: 'i-lucide-calculator' },
]

const warnings = computed(() => (file.value === null ? [] : tripWarningTexts(file.value, employees.value, workbook.value?.ownerAdvances ?? [], workbook.value?.director ?? null)))

const title = computed(() => (file.value === null ? '' : words.trip.title(file.value.trip.number)))
const description = computed(() => {
  if (file.value === null) return ''
  const { trip } = file.value
  return words.trip.description(travellerName(trip.traveller, employees.value), destinationText(trip), tripDates(trip))
})
</script>

<template>
  <DetailsPage :back="back" :state="pageState" :title="title" :description="description" :missing="missing" class="max-w-measure" data-testid="trip-page">
    <template v-if="file" #actions>
      <UButton :to="editTripLink(file.trip.id)" :label="words.trip.edit" icon="i-lucide-pencil" color="neutral" variant="outline" data-testid="trip-edit" />
    </template>
    <template v-if="file && workbook">
      <UAlert v-for="(warning, index) in warnings" :key="index" :icon="TONE_ICONS.warning" color="warning" variant="subtle" :description="warning" data-testid="trip-warning" />
      <PageTabs :tabs="tabs" :label="words.trip.tabsLabel" data-testid="trip-tabs">
        <template #order>
          <TripOrderPanel :file="file" :employees="employees" :company="workbook.settings.invoicing" />
        </template>
        <template #settlement>
          <TripSettlementPanel :file="file" :employees="employees" />
        </template>
      </PageTabs>
    </template>
  </DetailsPage>
</template>
