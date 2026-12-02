<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import UAlert from '@nuxt/ui/components/Alert.vue'
import USelect from '@nuxt/ui/components/Select.vue'

import { yearOfMonth } from '../../../../../../shared/calendar/monthKey'
import { useRates } from '../../../../../../shared/rates/application/pageRates'
import { everydayRates } from '../../../../../../shared/rates/domain/ratesState'
import { monthLabel, shortMonthName } from '../../../../../../shared/calendar/monthLabel'
import ChoiceButtons from '../../../../../../shared/ui/ChoiceButtons.vue'
import PageHeader from '../../../../../../shared/ui/PageHeader.vue'
import PageTabs from '../../../../../../shared/ui/PageTabs.vue'
import type { PageTab } from '../../../../../../shared/ui/PageTabs.vue'
import { useFilters } from '../../../../filters/application/filterStore'
import type { DrillTarget } from '../../../../filters/domain/drillTarget'
import { useSettings } from '../../../../settings/application/useSettings'
import FactTabCard from '../../../../workbook/presentation/FactTabCard.vue'
import { useBookedWorkbook } from '../../../../transactions/application/useBookedWorkbook'
import { ledgerWindowOf } from '../../../../workbook/domain/workbook'
import LedgerGate from '../../../../workbook/presentation/LedgerGate.vue'
import type { Employee } from '../../domain/employees/employees'
import { employeeOfFields, readEmployees } from '../../domain/employees/employeesReading'
import { employeeLink, newEmployeeLink } from './employeeLinks'
import { hrDooWorkbook } from '../../domain/hrDooPart'
import { EMPLOYEE_WRITES } from '../../domain/hrDooWrites'
import { salaryReconciliation } from '../../domain/salaries/salaryReconciliation'
import { EMPLOYEE_COLUMNS } from '../editorColumns'
import OwnerPayOff from '../OwnerPayOff.vue'
import SalaryMonthPanel from './SalaryMonthPanel.vue'
import SalaryOverTimePanel from './SalaryOverTimePanel.vue'
import SalaryPeoplePanel from './SalaryPeoplePanel.vue'
import TripReportsCard from './TripReportsCard.vue'
import { chosenPayday, paydayYears, salaryYearRows } from '../../domain/salaries/salaryFigures'
import { employeeName, peopleRows, salaryMonthView } from './salariesView'
import { words as packWords } from '../words'
import { words } from './words'

/** Each payday's pay split into where the money goes, the app and the bank set against each other, and the people the company pays. */
const settings = useSettings()
const { drillLocation } = useFilters()
const route = useRoute()
const router = useRouter()

/** With split rows in their parts, so a part in a pay or tax-free category counts on its own. */
const booked = useBookedWorkbook()
const rates = useRates()
const workbook = computed(() => (booked.value === null ? null : hrDooWorkbook(booked.value)))
const ledgerWindow = computed(() => (workbook.value === null ? null : ledgerWindowOf(workbook.value.transactions)))
const reconciliation = computed(() => (workbook.value === null ? null : salaryReconciliation(workbook.value, everydayRates(rates.value))))

const text = (key: string): string | null => (typeof route.query[key] === 'string' && route.query[key] !== '' ? route.query[key] : null)

const payday = computed(() => {
  const current = reconciliation.value
  const ledger = ledgerWindow.value
  if (current === null || ledger === null) return null
  const year = text('year')
  return chosenPayday(current, { year: year === null ? null : Number(year), payday: text('month') }, ledger.partMonth)
})

const year = computed(() => (payday.value === null ? null : yearOfMonth(payday.value.payday)))
const years = computed(() => (reconciliation.value === null ? [] : paydayYears(reconciliation.value)))
const yearChoices = computed(() => years.value.map((option) => ({ value: String(option), label: String(option) })))
const paydayChoices = computed(
  () =>
    reconciliation.value?.paydays
      .filter((entry) => yearOfMonth(entry.payday) === year.value)
      .map((entry) => ({ value: entry.payday, label: shortMonthName(entry.payday), ariaLabel: words.screen.paidIn(monthLabel(entry.payday)) })) ?? [],
)

const employees = computed(() => workbook.value?.employees ?? [])
const employee = computed(() => {
  const asked = text('employee')
  return employees.value.some((candidate) => candidate.slug === asked) ? asked : null
})
const EVERYONE = 'everyone'
const employeeItems = computed(() => [{ label: words.everyone, value: EVERYONE }, ...employees.value.map((candidate) => ({ label: employeeName(candidate), value: candidate.slug }))])

const tabs = computed((): PageTab[] => [
  { value: 'month', label: words.screen.tabs.month, icon: 'i-lucide-calendar-days' },
  { value: 'over-time', label: words.screen.tabs.overTime, icon: 'i-lucide-chart-column' },
  ...(employees.value.length >= 2 ? [{ value: 'people', label: words.screen.tabs.people, icon: 'i-lucide-users', count: employees.value.length }] : []),
])

const link = (drill: DrillTarget | null) => (drill === null ? null : drillLocation(drill))

function choose(changes: Readonly<Record<string, string | null>>): void {
  const query = { ...route.query }
  for (const [key, value] of Object.entries(changes)) {
    if (value === null) delete query[key]
    else query[key] = value
  }
  void router.replace({ query })
}

const month = computed(() => {
  const ledger = ledgerWindow.value
  const shown = payday.value
  if (ledger === null || shown === null) return null
  return salaryMonthView(shown, { payday: shown.payday, employee: employee.value }, ledger.partMonth, { query: route.query, hash: '#salary-problems' }, link)
})

const overTime = computed(() => {
  const current = reconciliation.value
  const ledger = ledgerWindow.value
  return current === null || ledger === null || year.value === null ? null : salaryYearRows(current, year.value, employee.value, ledger.partMonth)
})

const people = computed(() => (payday.value === null ? null : peopleRows(payday.value)))

/** The Month tab on a payday, for the employee in view or everyone. */
function monthLink(paydayMonth: string) {
  const { tab: _tab, ...others } = route.query
  return { query: { ...others, year: paydayMonth.slice(0, 4), month: paydayMonth } }
}
</script>

<template>
  <section class="flex flex-col gap-6">
    <PageHeader :title="packWords.screens.salaries" :description="words.screen.description" />
    <OwnerPayOff v-if="!settings.ownerPayModule" />
    <LedgerGate v-else>
      <template v-if="workbook">
        <UAlert
          v-if="workbook.director === null"
          icon="i-lucide-user-plus"
          color="neutral"
          variant="subtle"
          :title="words.screen.noDirectorTitle"
          :description="words.screen.noDirectorDescription"
          data-testid="no-director"
        />

        <PageTabs v-if="employees.length > 0 && payday && month" :tabs="tabs" :label="words.screen.tabs.label" data-testid="salaries-tabs">
          <template #above>
            <div class="flex flex-col gap-3" data-testid="salaries-choice">
              <ChoiceButtons :model-value="String(year)" :options="yearChoices" :label="words.screen.year" @update:model-value="choose({ year: $event, month: null })" />
              <ChoiceButtons
                :model-value="payday.payday"
                :options="paydayChoices"
                :label="words.screen.payday"
                data-testid="salaries-paydays"
                @update:model-value="choose({ year: $event.slice(0, 4), month: $event })"
              />
              <USelect
                v-if="employees.length >= 2"
                :model-value="employee ?? EVERYONE"
                :items="employeeItems"
                :aria-label="words.screen.employee"
                class="w-full sm:w-56"
                data-testid="salaries-employee"
                @update:model-value="(picked: string) => choose({ employee: picked === EVERYONE ? null : picked })"
              />
            </div>
          </template>
          <template #month>
            <SalaryMonthPanel :view="month" />
            <TripReportsCard :workbook="workbook" :month="payday.payday" :employee="employee" class="mt-6" />
          </template>
          <template #over-time>
            <SalaryOverTimePanel v-if="overTime && year !== null" :rows="overTime" :year="year" :month-link="monthLink" />
          </template>
          <template #people>
            <SalaryPeoplePanel v-if="people" :rows="people" :label="month.label" />
          </template>
        </PageTabs>
        <p v-else-if="employees.length > 0" class="type-body" data-testid="salaries-no-payday">
          {{ words.screen.noPaydayBefore }}<span class="identifier">salary</span>{{ words.screen.noPaydayAfter }}
        </p>

        <FactTabCard
          id="employee-rows"
          :rules="EMPLOYEE_WRITES"
          :title="words.screen.employees"
          :description="words.screen.employeesDescription"
          collapse-id="salaries.employees"
          :columns="EMPLOYEE_COLUMNS"
          :read="readEmployees"
          :make="employeeOfFields"
          :saved-title="words.screen.employeesSaved"
          :start-collapsed="employees.length > 0 && month !== null"
          :reveal="route.hash === '#employee-rows'"
          :open-to="(kept: Employee) => employeeLink(kept.slug)"
          :add-to="newEmployeeLink()"
        />
      </template>
    </LedgerGate>
  </section>
</template>
