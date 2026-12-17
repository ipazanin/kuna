<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import UButton from '@nuxt/ui/components/Button.vue'

import { today } from '../../../../../../shared/calendar/civilDate'
import { dayLabel, dayRangeLabel } from '../../../../../../shared/calendar/dayLabel'
import { formatMoney } from '../../../../../../shared/money/moneyFormat'
import AppCard from '../../../../../../shared/ui/AppCard.vue'
import DetailsPage from '../../../../../../shared/ui/DetailsPage.vue'
import EmptyState from '../../../../../../shared/ui/EmptyState.vue'
import FactGrid from '../../../../../../shared/ui/FactGrid.vue'
import type { Fact } from '../../../../../../shared/ui/FactGrid.vue'
import FigureTable from '../../../../../../shared/ui/FigureTable.vue'
import KpiTile from '../../../../../../shared/ui/KpiTile.vue'
import ListRow from '../../../../../../shared/ui/ListRow.vue'
import MoneyText from '../../../../../../shared/ui/MoneyText.vue'
import { detailsStateOf } from '../../../../../../shared/ui/detailsPage'
import { useBookedWorkbook } from '../../../../transactions/application/useBookedWorkbook'
import { listedRows } from '../../../../transactions/domain/listedRows'
import LedgerRowsCard from '../../../../transactions/presentation/LedgerRowsCard.vue'
import { useDisplayNames } from '../../../../workbook/application/useDisplayNames'
import { useWorkbook } from '../../../../workbook/application/workbookStore'
import type { GrantClawback } from '../../domain/grants/grants'
import { clawbackExposure, deferredOn } from '../../domain/grants/grantRelease'
import { grantStanding } from '../../domain/grants/grantStanding'
import { hrDooWorkbook } from '../../domain/hrDooPart'
import { words as packWords } from '../words'
import { ASSETS_LINK } from '../year/yearLinks'
import { assetLink, editGrantLink, grantSlugNamed } from './assetLinks'
import { words } from './words'

/**
 * One grant at the rates the workbook asks for: its amount and what of it is not yet income today, its terms, the bank rows that
 * brought it in, which open their pages, the assets it paid for, which open theirs, and its release per year. Edit opens its edit page.
 */
const { state } = useWorkbook()
const booked = useBookedWorkbook()
const names = useDisplayNames()
const route = useRoute()

const said = words.grantPage
const columns = packWords.grantColumns
const on = today()

const slug = computed(() => grantSlugNamed(route.query.grant))
const grant = computed(() => (booked.value === null || slug.value === null ? null : (hrDooWorkbook(booked.value).grants.find((candidate) => candidate.slug === slug.value) ?? null)))
/** The grant's figures, or why they could not be worked out, such as a year the ruleset holds no rate for. */
const reading = computed(() => {
  if (booked.value === null || slug.value === null) return null
  try {
    return { standing: grantStanding(hrDooWorkbook(booked.value), slug.value), failure: null }
  } catch (failure) {
    if (failure instanceof RangeError) return { standing: null, failure: failure.message }
    throw failure
  }
})
const standing = computed(() => reading.value?.standing ?? null)
const pageState = computed(() => detailsStateOf(state, grant.value !== null))
const back = { to: ASSETS_LINK, label: said.allGrants }
const missing = { title: said.grant, line: said.missing, description: said.missingHelp, icon: 'i-lucide-hand-coins' }

function clawbackText(clawback: GrantClawback): string {
  return clawback === 'whole' ? said.whole : formatMoney(clawback)
}

const facts = computed((): Fact[] => {
  const shown = grant.value
  if (shown === null) return []
  const exposure = clawbackExposure(shown, on)
  const employmentUntil = shown.employmentRequiredUntil
  return [
    { label: columns.received, value: dayLabel(shown.received) },
    ...(shown.parts === null
      ? []
      : [
          { label: columns.fixed_part, amount: { cents: shown.parts.fixed } },
          { label: columns.variable_part, amount: { cents: shown.parts.variable } },
        ]),
    ...(shown.period === null ? [] : [{ label: said.period, value: dayRangeLabel(shown.period) }]),
    ...(shown.clawbackFirstYear === null ? [] : [{ label: columns.clawback_year1, value: clawbackText(shown.clawbackFirstYear) }]),
    ...(shown.clawbackSecondYear === null ? [] : [{ label: columns.clawback_year2, value: clawbackText(shown.clawbackSecondYear) }]),
    ...(employmentUntil === null ? [] : [{ label: words.grants.employmentUntil, value: dayLabel(employmentUntil) }]),
    ...(exposure === null
      ? []
      : [{ label: words.grants.repaidToday, amount: { cents: exposure.amount.amount }, ...(exposure.until === null ? {} : { caption: words.grants.holdsUntil(dayLabel(exposure.until)) }) }]),
    { label: columns.release, value: shown.release === 'fixed-then-assets' ? words.fixedThenAssets : words.straightLine(shown.period === null ? null : dayRangeLabel(shown.period)), wide: true },
    ...(shown.note === '' ? [] : [{ label: columns.note, value: shown.note, wide: true }]),
  ]
})

const deferred = computed(() => (standing.value === null ? null : deferredOn(standing.value.release, on).amount))
const receipts = computed(() => listedRows(standing.value?.receipts ?? [], []))
</script>

<template>
  <DetailsPage :back="back" :state="pageState" :title="grant?.slug ?? ''" :description="said.grant" :missing="missing" class="max-w-measure" data-testid="grant-page">
    <template v-if="grant !== null" #actions>
      <UButton :to="editGrantLink(grant.slug)" :label="said.edit" icon="i-lucide-pencil" color="neutral" variant="outline" data-testid="grant-page-edit" />
    </template>
    <template v-if="grant !== null">
      <KpiTile :label="said.amount" :value="formatMoney(grant.amount)" :caption="deferred === null ? '' : said.deferredToday(formatMoney(deferred))" :to="null" data-testid="grant-amount">
        <template #value><MoneyText :cents="grant.amount" :data-amount="grant.amount" /></template>
      </KpiTile>
      <AppCard :title="said.details" data-testid="grant-details">
        <FactGrid :facts="facts" text class="px-4 pt-3 pb-4 sm:px-5" />
      </AppCard>
      <EmptyState v-if="reading?.failure" :title="said.failed" :description="reading.failure" tone="error" />
      <template v-if="standing !== null">
        <LedgerRowsCard
          v-if="receipts.length > 0"
          :rows="receipts"
          :title="said.receipts"
          :subtitle="said.receiptsSubtitle"
          :row-title="(row) => row.counterparty || names.category(row.category)"
          :caption="(row) => dayLabel(row.date)"
          row-test-id="grant-receipt-open"
          data-testid="grant-receipts"
        />
        <AppCard v-else :title="said.receipts" data-testid="grant-receipts">
          <EmptyState line :title="said.noReceipt" />
        </AppCard>
        <AppCard v-if="standing.assets.length > 0" :title="said.assets" :subtitle="said.assetsSubtitle" data-testid="grant-assets">
          <ul class="row-list near-figures flex flex-col py-2">
            <li v-for="schedule in standing.assets" :key="schedule.asset.id" class="border-t border-default first:border-t-0">
              <ListRow
                :to="assetLink(schedule.asset)"
                :title="schedule.asset.name"
                :caption="said.assetCaption(words.groups[schedule.asset.group], dayLabel(schedule.asset.bought))"
                data-testid="grant-asset-open"
              >
                <template #amount><MoneyText :cents="schedule.cost.amount" /></template>
              </ListRow>
            </li>
          </ul>
        </AppCard>
        <AppCard :title="said.years" :subtitle="said.yearsSubtitle" data-testid="grant-years">
          <FigureTable :label="said.years" class="px-1 sm:px-2">
            <thead>
              <tr>
                <th scope="col" class="text-start">{{ words.grants.year }}</th>
                <th scope="col" class="text-end">{{ words.grants.released }}</th>
                <th scope="col" class="cell-wraps text-end">{{ words.grants.deferredAtYearEnd }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="year in standing.release.years" :key="year.year">
                <th scope="row" class="figure text-start font-normal text-toned">{{ year.year }}</th>
                <td class="text-end"><MoneyText :cents="year.released.amount" /></td>
                <td class="text-end"><MoneyText :cents="year.deferredAtYearEnd.amount" /></td>
              </tr>
            </tbody>
          </FigureTable>
          <p v-if="standing.release.neverReleased.amount > 0" class="px-4 pb-4 type-caption sm:px-5">
            <MoneyText :cents="standing.release.neverReleased.amount" class="text-toned" />{{ words.grants.neverReleased }}
          </p>
        </AppCard>
      </template>
    </template>
  </DetailsPage>
</template>
