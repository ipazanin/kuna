<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import UButton from '@nuxt/ui/components/Button.vue'

import { dayLabel } from '../../../../../../shared/calendar/dayLabel'
import { monthLabel } from '../../../../../../shared/calendar/monthLabel'
import { formatMoney } from '../../../../../../shared/money/moneyFormat'
import { useRates } from '../../../../../../shared/rates/application/pageRates'
import { everydayRates } from '../../../../../../shared/rates/domain/ratesState'
import { groupedIban } from '../../../../../../shared/text/iban'
import AppCard from '../../../../../../shared/ui/AppCard.vue'
import DetailsPage from '../../../../../../shared/ui/DetailsPage.vue'
import EmptyState from '../../../../../../shared/ui/EmptyState.vue'
import FactGrid from '../../../../../../shared/ui/FactGrid.vue'
import type { Fact } from '../../../../../../shared/ui/FactGrid.vue'
import KpiTile from '../../../../../../shared/ui/KpiTile.vue'
import ListRow from '../../../../../../shared/ui/ListRow.vue'
import MoneyText from '../../../../../../shared/ui/MoneyText.vue'
import ShowAllButton, { FIRST_SHOWN } from '../../../../../../shared/ui/ShowAllButton.vue'
import { detailsStateOf } from '../../../../../../shared/ui/detailsPage'
import { rowsWithCounterparty } from '../../../../counterparties/domain/counterpartyFigures'
import { cardSettlementAccounts } from '../../../../settings/domain/cardSettlementAccounts'
import { counterpartyLink } from '../../../../counterparties/presentation/counterpartyLinks'
import { useBookedWorkbook } from '../../../../transactions/application/useBookedWorkbook'
import { listedRows } from '../../../../transactions/domain/listedRows'
import LedgerRowsCard from '../../../../transactions/presentation/LedgerRowsCard.vue'
import { useDisplayNames } from '../../../../workbook/application/useDisplayNames'
import { useWorkbook } from '../../../../workbook/application/workbookStore'
import { counterpartyKeyOfIban } from '../../../../workbook/domain/counterpartyIdentity'
import { employeeStanding } from '../../domain/employees/employeeStanding'
import type { EmployeePay } from '../../domain/employees/employeeStanding'
import { hrDooWorkbook } from '../../domain/hrDooPart'
import { salaryReconciliation } from '../../domain/salaries/salaryReconciliation'
import { advanceName } from '../advanceName'
import { advanceLink } from '../ownerLinks'
import { tripRowOf } from '../trips/tripsView'
import { words as tripWords } from '../trips/words'
import { words as packWords } from '../words'
import { EMPLOYEES_LINK, editEmployeeLink, employeeMonthLink, employeeSlugNamed } from './employeeLinks'
import { employeeName } from './salariesView'
import { words } from './words'

/**
 * One employee over every month: their net pay on the newest payday, their details, their pay by payday, each opening its month on
 * Salaries, their travel orders, the costs the director paid privately as the owner, and the bank rows to their accounts, each
 * opening its own page. An IBAN the bank rows name opens its counterparty's page. Edit opens their edit page.
 */
const { state } = useWorkbook()
const booked = useBookedWorkbook()
const rates = useRates()
const names = useDisplayNames()
const route = useRoute()

const said = words.employeePage
const columns = packWords.employeeColumns

const slug = computed(() => employeeSlugNamed(route.query.employee))
const standing = computed(() => {
  if (booked.value === null || slug.value === null) return null
  const workbook = hrDooWorkbook(booked.value)
  return employeeStanding(workbook, salaryReconciliation(workbook, everydayRates(rates.value)), slug.value)
})
const employee = computed(() => standing.value?.employee ?? null)
const pageState = computed(() => detailsStateOf(state, standing.value !== null))
const back = { to: EMPLOYEES_LINK, label: said.allEmployees }
const missing = { title: said.employee, line: said.missing, description: said.missingHelp, icon: 'i-lucide-user-x' }

/** The newest payday whose payroll is paid, or the running one while it is the only one. */
const newest = computed(() => {
  const pay = standing.value?.pay ?? []
  return pay.find((entry) => !entry.unpaid) ?? pay[0] ?? null
})

const facts = computed((): Fact[] => {
  const shown = employee.value
  const workbook = booked.value
  if (shown === null || workbook === null) return []
  const counterparties = shown.ibans.map((iban) => ({ iban, key: counterpartyKeyOfIban(iban) }))
  const cardAccounts = cardSettlementAccounts(workbook.settings)
  const everyPaid = counterparties.length > 0 && counterparties.every(({ key }) => rowsWithCounterparty(workbook.transactions, key, cardAccounts).length > 0)
  const text = (label: string, value: string, wide = false): Fact[] => (value === '' ? [] : [{ label, value, wide }])
  const yesOrNo = (flag: boolean) => (flag ? said.yes : said.no)
  return [
    ...(shown.name === '' ? [] : text(columns.employee, shown.slug)),
    ...text(columns.residence_city, shown.residenceCity),
    ...(shown.agreedGross === null ? [] : [{ label: columns.agreed_gross, amount: { cents: shown.agreedGross } }]),
    ...text(columns.from, dayLabel(shown.from)),
    ...(shown.to === null ? [] : text(columns.to, dayLabel(shown.to))),
    ...text(columns.pension_pillar_2, yesOrNo(shown.pensionPillarTwo)),
    ...text(columns.dependants, String(shown.dependants)),
    ...(shown.birthYear === null ? [] : text(columns.birth_year, String(shown.birthYear))),
    ...(everyPaid
      ? [
          {
            label: columns.iban,
            value: shown.ibans.map(groupedIban).join(', '),
            wide: true,
            links: counterparties.map(({ iban, key }) => ({ text: groupedIban(iban), to: counterpartyLink(key) })),
          },
        ]
      : text(columns.iban, shown.ibans.map(groupedIban).join('\n'), true)),
  ]
})

const payExpanded = ref(false)
const pay = computed(() => {
  const all = standing.value?.pay ?? []
  return payExpanded.value ? all : all.slice(0, FIRST_SHOWN)
})

function payCaption(entry: EmployeePay): string {
  const parts = [said.payCaption(formatMoney(entry.pay.gross), formatMoney(entry.pay.cost))]
  if (entry.unpaid) parts.push(said.running)
  if (entry.pay.problems > 0) parts.push(said.problems(entry.pay.problems))
  return parts.join(', ')
}

const trips = computed(() => {
  const workbook = booked.value
  if (workbook === null) return []
  const { employees } = hrDooWorkbook(workbook)
  return (standing.value?.trips ?? []).map((file) => tripRowOf(file, employees, everydayRates(rates.value)))
})
const tripsExpanded = ref(false)
const shownTrips = computed(() => (tripsExpanded.value ? trips.value : trips.value.slice(0, FIRST_SHOWN)))

const advancesExpanded = ref(false)
const advances = computed(() => {
  const all = standing.value?.advances ?? []
  return advancesExpanded.value ? all : all.slice(0, FIRST_SHOWN)
})

const payments = computed(() => listedRows(standing.value?.payments ?? [], []))
</script>

<template>
  <DetailsPage
    :back="back"
    :state="pageState"
    :title="employee === null ? '' : employeeName(employee)"
    :description="employee?.director ? said.director : said.employee"
    :missing="missing"
    class="max-w-measure"
    data-testid="employee-page"
  >
    <template #actions>
      <UButton v-if="slug !== null" :to="editEmployeeLink(slug)" :label="said.edit" icon="i-lucide-pencil" color="neutral" variant="outline" data-testid="employee-page-edit" />
    </template>
    <template v-if="standing !== null && employee !== null">
      <KpiTile
        v-if="newest !== null"
        :label="said.netPay"
        :value="formatMoney(newest.pay.net)"
        :caption="newest.unpaid ? said.stillRunning(monthLabel(newest.payday)) : words.screen.paidIn(monthLabel(newest.payday))"
        :to="null"
        data-testid="employee-net-pay"
      >
        <template #value><MoneyText :cents="newest.pay.net" :data-amount="newest.pay.net" /></template>
      </KpiTile>
      <AppCard :title="said.details" data-testid="employee-details">
        <FactGrid :facts="facts" text class="px-4 pb-4 sm:px-5" />
      </AppCard>
      <AppCard :title="said.pay" :subtitle="said.paySubtitle" data-testid="employee-pay">
        <EmptyState v-if="standing.pay.length === 0" line :title="said.noPay" />
        <template v-else>
          <ul class="row-list near-figures flex flex-col pb-2">
            <li v-for="entry in pay" :key="entry.payday" class="border-t border-default first:border-t-0">
              <ListRow :to="employeeMonthLink(entry.payday, employee.slug)" :title="monthLabel(entry.payday)" :caption="payCaption(entry)" data-testid="employee-pay-month">
                <template #amount><MoneyText :cents="entry.pay.net" :data-amount="entry.pay.net" /></template>
              </ListRow>
            </li>
          </ul>
          <ShowAllButton v-if="standing.pay.length > FIRST_SHOWN" v-model:expanded="payExpanded" :total="standing.pay.length" class="px-4 pb-4 sm:px-5" />
        </template>
      </AppCard>
      <AppCard v-if="trips.length > 0" :title="said.trips" :subtitle="said.tripsSubtitle" data-testid="employee-trips">
        <ul class="row-list near-figures flex flex-col pb-2">
          <li v-for="trip in shownTrips" :key="trip.key" class="border-t border-default first:border-t-0">
            <ListRow
              :to="trip.to"
              :title="`${trip.number} ${trip.destination}`"
              :caption="[trip.dates, trip.status.label, ...(trip.paysBack ? [tripWords.settlementFigures.toReturn] : [])].join(', ')"
              data-testid="employee-trip"
            >
              <template v-if="trip.payout !== null" #amount><MoneyText :cents="trip.payout" /></template>
            </ListRow>
          </li>
        </ul>
        <ShowAllButton v-if="trips.length > FIRST_SHOWN" v-model:expanded="tripsExpanded" :total="trips.length" class="px-4 pb-4 sm:px-5" />
      </AppCard>
      <AppCard v-if="standing.advances.length > 0" :title="said.advances" :subtitle="said.advancesSubtitle" data-testid="employee-advances">
        <ul class="row-list near-figures flex flex-col pb-2">
          <li v-for="advance in advances" :key="advance.id" class="border-t border-default first:border-t-0">
            <ListRow :to="advanceLink(advance)" :title="advanceName(advance, names)" :caption="dayLabel(advance.date)" data-testid="employee-advance">
              <template #amount><MoneyText :cents="advance.amount" /></template>
            </ListRow>
          </li>
        </ul>
        <ShowAllButton v-if="standing.advances.length > FIRST_SHOWN" v-model:expanded="advancesExpanded" :total="standing.advances.length" class="px-4 pb-4 sm:px-5" />
      </AppCard>
      <LedgerRowsCard
        v-if="payments.length > 0"
        :rows="payments"
        :title="said.payments"
        :subtitle="said.paymentsSubtitle"
        :row-title="(row) => names.category(row.category)"
        :caption="(row) => dayLabel(row.date)"
        row-test-id="employee-payment-open"
        data-testid="employee-payments"
      />
    </template>
  </DetailsPage>
</template>
