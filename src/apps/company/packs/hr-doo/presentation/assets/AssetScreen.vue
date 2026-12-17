<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import UButton from '@nuxt/ui/components/Button.vue'

import { today } from '../../../../../../shared/calendar/civilDate'
import { dayLabel } from '../../../../../../shared/calendar/dayLabel'
import { formatMoney } from '../../../../../../shared/money/moneyFormat'
import { percentText } from '../../../../../../shared/money/percent'
import AppCard from '../../../../../../shared/ui/AppCard.vue'
import DetailsPage from '../../../../../../shared/ui/DetailsPage.vue'
import EmptyState from '../../../../../../shared/ui/EmptyState.vue'
import FactGrid from '../../../../../../shared/ui/FactGrid.vue'
import type { Fact } from '../../../../../../shared/ui/FactGrid.vue'
import FigureTable from '../../../../../../shared/ui/FigureTable.vue'
import KpiTile from '../../../../../../shared/ui/KpiTile.vue'
import MoneyText from '../../../../../../shared/ui/MoneyText.vue'
import { detailsStateOf } from '../../../../../../shared/ui/detailsPage'
import { useBookedWorkbook } from '../../../../transactions/application/useBookedWorkbook'
import { listedRows } from '../../../../transactions/domain/listedRows'
import LedgerRowsCard from '../../../../transactions/presentation/LedgerRowsCard.vue'
import { useDisplayNames } from '../../../../workbook/application/useDisplayNames'
import { useWorkbook } from '../../../../workbook/application/workbookStore'
import { assetStanding } from '../../domain/assets/assetStanding'
import { accumulatedDepreciationOn, bookValueOn } from '../../domain/assets/depreciationSchedule'
import { hrDooWorkbook } from '../../domain/hrDooPart'
import { ruleLink } from '../../ruleset/presentation/taxRuleLinks'
import { words as packWords } from '../words'
import { ASSETS_LINK } from '../year/yearLinks'
import { assetIdNamed, editAssetLink, grantLink } from './assetLinks'
import { words } from './words'

/**
 * One asset at the rates the workbook asks for: its book value today, its details, the ledger payment that bought it, which opens
 * its row's page, and its depreciation per year. Its grant opens the grant's page and its rate the rule. Edit opens its edit page.
 */
const { state } = useWorkbook()
const booked = useBookedWorkbook()
const names = useDisplayNames()
const route = useRoute()

const said = words.assetPage
const columns = packWords.assetColumns
const on = today()

const id = computed(() => assetIdNamed(route.query.asset))
const asset = computed(() => (booked.value === null || id.value === null ? null : (hrDooWorkbook(booked.value).assets.find((candidate) => candidate.id === id.value) ?? null)))
/** The asset's figures, or why they could not be worked out, such as a year the ruleset holds no rate for. */
const reading = computed(() => {
  if (booked.value === null || id.value === null) return null
  try {
    return { standing: assetStanding(hrDooWorkbook(booked.value), id.value), failure: null }
  } catch (failure) {
    if (failure instanceof RangeError) return { standing: null, failure: failure.message }
    throw failure
  }
})
const standing = computed(() => reading.value?.standing ?? null)
const pageState = computed(() => detailsStateOf(state, asset.value !== null))
const back = { to: ASSETS_LINK, label: said.allAssets }
const missing = { title: said.asset, line: said.missing, description: said.missingHelp, icon: 'i-lucide-package-x' }

const bookValue = computed(() => (standing.value === null ? null : bookValueOn(standing.value.schedule, on).amount))

/** "Written off 12 Jun 2025" once nothing is left on the books, else the cost the book value is of. */
const caption = computed(() => {
  const shown = standing.value
  if (shown === null) return ''
  const { schedule } = shown
  if (schedule.writeOff !== null && schedule.writeOff.on <= on) return (schedule.treatment === 'small-inventory' ? words.writtenOff : words.disposed)(dayLabel(schedule.writeOff.on))
  return said.ofCost(formatMoney(schedule.cost.amount))
})

const facts = computed((): Fact[] => {
  const shown = standing.value
  if (shown === null) return []
  const { schedule, grant } = shown
  const { asset: kept } = schedule
  const rateYear = schedule.years.at(-1)
  const rate = schedule.treatment === 'small-inventory' || rateYear === undefined ? words.smallInventory : words.rate(percentText(rateYear.rate), rateYear.doubled)
  const rateRule = ruleLink(schedule.treatment === 'small-inventory' ? 'hr.cit.asset-threshold' : 'hr.cit.depreciation-rates')
  return [
    { label: columns.bought, value: dayLabel(kept.bought) },
    ...(kept.inUse === kept.bought ? [] : [{ label: columns.in_use, value: dayLabel(kept.inUse) }]),
    { label: columns.cost_net, amount: { cents: kept.costNet } },
    ...(schedule.cost.amount === kept.costNet ? [] : [{ label: words.register.cost, amount: { cents: schedule.cost.amount } }]),
    { label: words.register.rate, value: rate, links: [{ text: rate, to: rateRule }] },
    ...(kept.doubledRate ? [{ label: columns.doubled, value: said.yes }] : []),
    { label: said.depreciatedToday, amount: { cents: accumulatedDepreciationOn(schedule, on).amount } },
    ...(kept.disposed === null ? [] : [{ label: columns.disposed, value: dayLabel(kept.disposed) }]),
    ...(kept.fundedBy === '' ? [] : [{ label: columns.funded_by, value: kept.fundedBy, ...(grant === null ? {} : { links: [{ text: kept.fundedBy, to: grantLink(kept.fundedBy) }] }) }]),
    ...(kept.ledgerReference === '' ? [] : [{ label: columns.ledger_reference, value: kept.ledgerReference }]),
    ...(kept.note === '' ? [] : [{ label: columns.note, value: kept.note, wide: true }]),
  ]
})

const payments = computed(() => {
  const payment = standing.value?.payment ?? null
  return payment === null ? [] : listedRows([payment.row], [])
})
</script>

<template>
  <DetailsPage
    :back="back"
    :state="pageState"
    :title="asset?.name ?? ''"
    :description="asset === null ? said.asset : words.groups[asset.group]"
    :missing="missing"
    class="max-w-measure"
    data-testid="asset-page"
  >
    <template v-if="asset !== null" #actions>
      <UButton :to="editAssetLink(asset)" :label="said.edit" icon="i-lucide-pencil" color="neutral" variant="outline" data-testid="asset-page-edit" />
    </template>
    <EmptyState v-if="reading?.failure" :title="said.failed" :description="reading.failure" tone="error" />
    <template v-if="standing !== null && bookValue !== null">
      <KpiTile :label="said.bookValueToday" :value="formatMoney(bookValue)" :caption="caption" :to="null" data-testid="asset-book-value">
        <template #value><MoneyText :cents="bookValue" :data-amount="bookValue" /></template>
      </KpiTile>
      <AppCard :title="said.details" data-testid="asset-details">
        <FactGrid :facts="facts" text class="px-4 pt-3 pb-4 sm:px-5" />
      </AppCard>
      <LedgerRowsCard
        v-if="payments.length > 0"
        :rows="payments"
        :title="said.payment"
        :subtitle="said.paymentSubtitle"
        :row-title="(row) => row.counterparty || names.category(row.category)"
        :caption="(row) => dayLabel(row.date)"
        row-test-id="asset-payment-open"
        data-testid="asset-payment"
      />
      <AppCard v-else :title="said.payment" data-testid="asset-payment">
        <EmptyState line :title="said.noPayment" />
      </AppCard>
      <AppCard :title="said.years" :subtitle="said.yearsSubtitle" data-testid="asset-years">
        <EmptyState v-if="standing.schedule.years.length === 0" line :title="said.noYears" />
        <FigureTable v-else :label="said.years" class="px-1 sm:px-2">
          <thead>
            <tr>
              <th scope="col" class="text-start">{{ words.grants.year }}</th>
              <th scope="col" class="text-end">{{ words.register.rate }}</th>
              <th scope="col" class="text-end">{{ words.changes.depreciation }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="year in standing.schedule.years" :key="year.year">
              <th scope="row" class="figure text-start font-normal text-toned">{{ year.year }}</th>
              <td class="figure text-end text-toned">{{ words.rate(percentText(year.rate), year.doubled) }}</td>
              <td class="cell-wraps text-end">
                <MoneyText :cents="year.charge.amount" />
                <p v-if="year.deductible.amount < year.charge.amount" class="type-caption">{{ said.yearDeductible }} <MoneyText :cents="year.deductible.amount" /></p>
              </td>
            </tr>
          </tbody>
        </FigureTable>
      </AppCard>
    </template>
  </DetailsPage>
</template>
