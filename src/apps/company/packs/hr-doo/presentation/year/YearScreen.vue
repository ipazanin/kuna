<script setup lang="ts">
import { computed, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import UAlert from '@nuxt/ui/components/Alert.vue'
import UIcon from '@nuxt/ui/components/Icon.vue'

import { yearOf } from '../../../../../../shared/calendar/civilDate'
import { dayLabel } from '../../../../../../shared/calendar/dayLabel'
import { yearOfMonth } from '../../../../../../shared/calendar/monthKey'
import ChoiceButtons from '../../../../../../shared/ui/ChoiceButtons.vue'
import DrillLink from '../../../../../../shared/ui/DrillLink.vue'
import { CATEGORIES_LINK } from '../../../../sorting/presentation/sortingLinks'
import PageHeader from '../../../../../../shared/ui/PageHeader.vue'
import PageTabs from '../../../../../../shared/ui/PageTabs.vue'
import type { PageTab } from '../../../../../../shared/ui/PageTabs.vue'
import { accountsOutOfCash } from '../../../../cash/domain/balances'
import CashLeftOutNote from '../../../../cash/presentation/CashLeftOutNote.vue'
import { useFilters } from '../../../../filters/application/filterStore'
import { useSettings } from '../../../../settings/application/useSettings'
import { useFilteredLedger } from '../../../../transactions/application/useFilteredLedger'
import { hrDooWorkbook } from '../../domain/hrDooPart'
import { newestBookingOf } from '../../../../workbook/domain/workbook'
import LedgerGate from '../../../../workbook/presentation/LedgerGate.vue'
import { useDisplayNames } from '../../../../workbook/application/useDisplayNames'
import type { RecordId } from '../../../../../../shared/storage/domain/recordId'
import EmptyState from '../../../../../../shared/ui/EmptyState.vue'
import ConfidenceBadge from '../../ruleset/presentation/ConfidenceBadge.vue'
import { RULES_CHECKED_SINCE } from '../../ruleset/ruleset'
import { planDefaults } from '../../domain/forecast/forecastYear'
import { FORECAST_NAMES } from '../../application/forecastWords'
import { PACK_ROLES, categoriesWithRole } from '../../domain/packRoles'
import { employmentFreeFrom } from '../../domain/scenarios/startingScenarios'
import { accrualRolesLeftOut } from '../accrualRoles'
import AssetsPanel from '../assets/AssetsPanel.vue'
import ForecastPanel from '../forecast/ForecastPanel.vue'
import { forecastState } from '../forecast/forecastView'
import PlanEditor from '../forecast/PlanEditor.vue'
import MissingRoles from '../MissingRoles.vue'
import OwnerPayOff from '../OwnerPayOff.vue'
import PayPanel from '../payScenarios/PayPanel.vue'
import { payState } from '../payScenarios/payScenariosView'
import TaxesPanel from '../taxes/TaxesPanel.vue'
import { WATCHED_WORDING, watchedGroups } from '../tracedFigureView'
import AccountantPanel from '../yearEnd/AccountantPanel.vue'
import { closedYearView } from '../yearEnd/closedYearView'
import StatementsPanel from '../yearEnd/StatementsPanel.vue'
import { shownYear, yearOptions } from '../../domain/yearChoice'
import type { YearTab } from '../../domain/yearChoice'
import { words as packWords } from '../words'
import { words } from './words'
import { yearTabLink } from './yearLinks'

const TAB_LABELS: Readonly<Record<YearTab, Omit<PageTab, 'value'>>> = {
  accountant: { label: words.tabs.accountant, icon: 'i-lucide-book-check' },
  statements: { label: words.tabs.statements, icon: 'i-lucide-file-spreadsheet' },
  forecast: { label: words.tabs.forecast, icon: 'i-lucide-telescope' },
  plan: { label: words.tabs.plan, icon: 'i-lucide-notebook-pen' },
  pay: { label: words.tabs.pay, icon: 'i-lucide-split' },
  taxes: { label: words.tabs.taxes, icon: 'i-lucide-landmark' },
  assets: { label: words.tabs.assets, icon: 'i-lucide-package' },
}

const filteredLedger = useFilteredLedger()
/** The filtered ledger with the workbook as booked and the pack's part of it, which every tab reads. */
const ledger = computed(() => {
  const filtered = filteredLedger.value
  return filtered === null ? null : { ...filtered, workbook: hrDooWorkbook(filtered.booked) }
})
/** Whether cash leaves out an account whose short name another account shares, which the year's cash figures then lack. */
const cashLeftOut = computed(() => accountsOutOfCash(ledger.value?.workbook.problems ?? []).length > 0)
const settings = useSettings()
const names = useDisplayNames()
const { drillLocation } = useFilters()
const route = useRoute()
const router = useRouter()

const checkedOn = dayLabel(RULES_CHECKED_SINCE)

/** The newest booking. Its year is the current one, which a link without a year opens. */
const asOf = computed(() => newestBookingOf(ledger.value?.workbook.transactions ?? []))

const options = computed(() => {
  const current = ledger.value
  const day = asOf.value
  if (current === null || day === null) return []
  const accountantYears = [...new Set(current.workbook.yearEndLines.map((line) => line.year))]
  return yearOptions(accountantYears, yearOfMonth(current.window.firstMonth), yearOf(day))
})

const yearChoices = computed(() => options.value.map((option) => ({ value: option.year, label: String(option.year) })))

const askedYear = computed(() => (typeof route.query.year === 'string' && route.query.year !== '' ? Number(route.query.year) : null))

const shown = computed(() => {
  const day = asOf.value
  if (day === null) return null
  const tab = typeof route.query.tab === 'string' ? route.query.tab : null
  const year = shownYear(options.value, askedYear.value, tab, yearOf(day))
  return options.value.find((option) => option.year === year) ?? null
})

/** A link that opened another year than it names, such as `?tab=statements` alone, gets that year into the address, so the next tab picked stays in it. */
watch(
  shown,
  (option) => {
    const day = asOf.value
    if (option === null || day === null || option.year === (askedYear.value ?? yearOf(day))) return
    void router.replace({ query: { ...route.query, year: String(option.year) }, hash: route.hash })
  },
  { immediate: true },
)

const tabs = computed((): PageTab[] => shown.value?.tabs.map((tab) => ({ value: tab, ...TAB_LABELS[tab] })) ?? [])

/** Another year keeps the open tab when it has one, and opens on its first tab otherwise. Its scenarios are its own, so the ones compared are not kept. */
function pickYear(picked: number): void {
  const { tab, compare: _compare, base: _base, ...others } = route.query
  const keepsTab = options.value.find((option) => option.year === picked)?.tabs.some((candidate) => candidate === tab) ?? false
  void router.replace({ query: { ...others, year: String(picked), ...(keepsTab && typeof tab === 'string' ? { tab } : {}) } })
}

function tabLink(tab: YearTab, hash = '') {
  return { ...yearTabLink(tab, { ...route.query, year: String(shown.value?.year ?? '') }), hash }
}

const link = (drill: Parameters<typeof drillLocation>[0] | null) => (drill === null ? null : drillLocation(drill))

/** A closed year with the accountant's lines set beside ours, or the reason it could not be worked out. */
const closed = computed(() => {
  const current = ledger.value
  const option = shown.value
  if (current === null || option === null || option.view !== 'closed') {
    return null
  }
  try {
    return { failure: null, view: closedYearView(current.workbook, option.year, link, tabLink('statements')) }
  } catch (failure) {
    if (failure instanceof RangeError) {
      return { failure: failure.message, view: null }
    }
    throw failure
  }
})

/** A year not closed yet, as it is likely to end. */
const forecast = computed(() => {
  const current = ledger.value
  const option = shown.value
  const day = asOf.value
  return current === null || option === null || day === null || option.view === 'closed' ? null : forecastState(current.workbook, option.year, day, { link })
})

/** The owner pay mixes of a year still to plan. */
const pay = computed(() => {
  const current = ledger.value
  const option = shown.value
  const day = asOf.value
  return current === null || option === null || day === null || option.view !== 'open' ? null : payState(current.workbook, option.year, day)
})

/** The plan tab's rows of a year still to plan. It needs no tax facts, so it is there while the forecast waits for one. */
const plan = computed(() => {
  const current = ledger.value
  const option = shown.value
  const day = asOf.value
  if (current === null || option === null || day === null || option.view !== 'open') {
    return null
  }
  const { workbook } = current
  const { year } = option
  const switchOn = employmentFreeFrom(year, workbook.grants)
  return {
    year,
    lines: workbook.planLines.filter((line) => line.year === year),
    defaults: planDefaults(workbook, year, day, FORECAST_NAMES),
    categories: workbook.categories,
    scenarios: workbook.payScenarios.filter((scenario) => scenario.year === year),
    notCounted: forecast.value?.state === 'ready' ? forecast.value.view.notCounted : new Map<RecordId, string>(),
    suggestedSwitch: switchOn === null || switchOn === `${year}-01-01` ? null : switchOn,
  }
})

/** The rules the forecast and the scenarios rest on that the ruleset only estimates for the year, said once. */
const watched = computed(() =>
  watchedGroups([
    ...(forecast.value?.state === 'ready' ? forecast.value.view.watched : []),
    ...(pay.value?.state === 'ready' ? pay.value.figures.entries.flatMap((entry) => (entry.kind === 'outcome' ? entry.outcome.watched : [])) : []),
  ]),
)

/** The roles the tabs read, said once under the header. */
const missingRoles = computed(() => {
  const categories = ledger.value?.workbook.categories ?? []
  return [...accrualRolesLeftOut(categories), ...(categoriesWithRole(categories, PACK_ROLES.watched).length === 0 ? [{ role: PACK_ROLES.watched, leftOut: words.noPaymentCalendar }] : [])]
})

const noVat = computed(() => closed.value?.view?.noVat ?? false)
const unregistered = computed(() => closed.value?.view?.unregistered ?? false)
</script>

<template>
  <section class="flex max-w-measure flex-col gap-6">
    <PageHeader :title="packWords.screens.year" :description="words.description">
      <template v-if="options.length > 1 && settings.ownerPayModule && shown" #actions>
        <ChoiceButtons :model-value="shown.year" :options="yearChoices" :label="words.picker" data-testid="year-picker" @update:model-value="pickYear" />
      </template>
    </PageHeader>
    <OwnerPayOff v-if="!settings.ownerPayModule" />
    <LedgerGate v-else>
      <template v-if="ledger && asOf && shown">
        <UAlert
          icon="i-lucide-info"
          color="neutral"
          variant="subtle"
          :title="words.banner.title"
          :description="words.banner.checked(checkedOn, forecast ? dayLabel(asOf) : null)"
          data-testid="planning-banner"
        />

        <div v-if="cashLeftOut || missingRoles.length > 0 || noVat || unregistered || watched.length > 0" class="flex flex-col gap-3">
          <CashLeftOutNote :problems="ledger.workbook.problems" />
          <p v-for="group in watched" :key="group.confidence" class="flex items-start gap-2 type-body" data-testid="year-watched">
            <ConfidenceBadge :confidence="group.confidence" />
            <span class="min-w-0">{{ words.watchedFor(WATCHED_WORDING[group.confidence], shown.year, group.rules.map((rule) => rule.title).join(', ')) }}</span>
          </p>
          <MissingRoles :missing="missingRoles" />
          <div v-if="noVat" class="flex items-start gap-2 type-body">
            <UIcon name="i-lucide-receipt" class="mt-0.5 size-4 shrink-0 text-warning" aria-hidden="true" />
            <p>
              {{ words.noVatBefore }}<span class="identifier">vat</span>{{ words.noVatAfter }}
              <DrillLink kind="record" :to="CATEGORIES_LINK" in-prose class="text-highlighted">{{ words.setOnCategories }}</DrillLink>
            </p>
          </div>
          <div v-if="unregistered" class="flex items-start gap-2 type-body">
            <UIcon name="i-lucide-calendar-x" class="mt-0.5 size-4 shrink-0 text-warning" aria-hidden="true" />
            <p>
              {{ words.unregistered(shown.year) }}
              <DrillLink kind="record" :to="{ path: '/company/settings', hash: '#company-registered' }" in-prose class="text-highlighted">{{ words.setOnSettings }}</DrillLink>
            </p>
          </div>
        </div>

        <PageTabs :tabs="tabs" :label="words.tabs.label" data-testid="year-tabs">
          <template #accountant>
            <EmptyState v-if="closed?.view === null" :title="words.notWorkedOut" :description="closed.failure ?? ''" tone="error" />
            <AccountantPanel v-else-if="closed?.view" :view="closed.view" :year="shown.year" />
          </template>
          <template #statements>
            <StatementsPanel :workbook="ledger.workbook" :year="shown.year" :view="closed?.view ?? null" />
          </template>
          <template #forecast>
            <ForecastPanel v-if="forecast" :forecast="forecast" :year="shown.year" />
          </template>
          <template #plan>
            <PlanEditor v-if="plan" v-bind="plan" :category-name="names.category" />
          </template>
          <template #pay>
            <PayPanel v-if="pay" :workbook="ledger.workbook" :year="shown.year" :pay="pay" :dividend="forecast?.state === 'ready' ? forecast.view.dividend : null" />
          </template>
          <template #taxes>
            <TaxesPanel :workbook="ledger.workbook" :window="ledger.window" :year="shown.year" :as-of="asOf" />
          </template>
          <template #assets>
            <AssetsPanel :workbook="ledger.workbook" :window="ledger.window" :year="shown.year" />
          </template>
        </PageTabs>
      </template>
    </LedgerGate>
  </section>
</template>
