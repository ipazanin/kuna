<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'

import { dayLabel } from '../../../../../shared/calendar/dayLabel'
import { formatMoney } from '../../../../../shared/money/moneyFormat'
import AppCard from '../../../../../shared/ui/AppCard.vue'
import DashboardGrid from '../../../../../shared/ui/DashboardGrid.vue'
import DetailsPage from '../../../../../shared/ui/DetailsPage.vue'
import EmptyState from '../../../../../shared/ui/EmptyState.vue'
import FactGrid from '../../../../../shared/ui/FactGrid.vue'
import type { Fact } from '../../../../../shared/ui/FactGrid.vue'
import KpiTile from '../../../../../shared/ui/KpiTile.vue'
import ListRow from '../../../../../shared/ui/ListRow.vue'
import MoneyText from '../../../../../shared/ui/MoneyText.vue'
import { detailsStateOf } from '../../../../../shared/ui/detailsPage'
import { categoryLink } from '../../../sorting/presentation/sortingLinks'
import { useBookedWorkbook } from '../../../transactions/application/useBookedWorkbook'
import { transactionLink } from '../../../transactions/presentation/transactionsLinks'
import { useDisplayNames } from '../../../workbook/application/useDisplayNames'
import { useWorkbook } from '../../../workbook/application/workbookStore'
import { itemIdOfRow } from '../../../workbook/domain/splits'
import { ownerLoans } from '../domain/ownerLoans'
import { loanPartOf } from './loanPart'
import { OWED_LINK, itemNamed } from './ownerLinks'
import { words } from './words'

/**
 * One loan to the owner, over the whole ledger: what of it is still owed, its bank row, category and status, the payment it is a
 * part of, and the repayments that closed it, each opening its bank row's page. A loan is a bank row, so its row's page edits it.
 */
const { state } = useWorkbook()
const booked = useBookedWorkbook()
const names = useDisplayNames()
const route = useRoute()

const item = computed(() => itemNamed(route.query.loan))
const loan = computed(() => {
  if (booked.value === null || item.value === null) return null
  return ownerLoans(booked.value.transactions, booked.value.categories).loans.find((candidate) => itemIdOfRow(candidate.row) === item.value) ?? null
})
const pageState = computed(() => detailsStateOf(state, loan.value !== null))
const back = { to: OWED_LINK, label: words.loanPage.allLoans }
const missing = { title: words.loanPage.loan, line: words.loanPage.missing, description: words.loanPage.missingHelp, icon: 'i-lucide-hand-coins' }

const outcome = computed(() => {
  const shown = loan.value
  if (shown === null) return ''
  if (shown.status === 'open') return words.loanPage.stillOwed(formatMoney(shown.remaining))
  return shown.repaidOn === null ? words.loanList.nothingLent : words.loanList.closedOn(dayLabel(shown.repaidOn))
})

const facts = computed((): Fact[] => {
  const shown = loan.value
  if (shown === null) return []
  const row = shown.row.split?.whole ?? shown.row
  const rowName = row.counterparty || row.description || dayLabel(row.date)
  const category = names.value.category(shown.row.category)
  const part = loanPartOf(shown)
  return [
    { label: words.loanPage.status, value: shown.status === 'open' ? words.loanList.stillOpen : words.loanList.repaid },
    { label: words.loanPage.bankRow, value: rowName, links: [{ text: rowName, to: transactionLink(row) }] },
    { label: words.loanPage.category, value: category, links: [{ text: category, to: categoryLink(shown.row.category) }] },
    ...(part === null ? [] : [{ label: words.loanPage.partOf, value: part, wide: true }]),
  ]
})
</script>

<template>
  <DetailsPage
    :back="back"
    :state="pageState"
    :title="loan === null ? '' : words.loanPage.named(dayLabel(loan.lentOn))"
    :description="words.loanPage.loan"
    :missing="missing"
    class="max-w-measure"
    data-testid="loan-page"
  >
    <template v-if="loan !== null">
      <DashboardGrid layout="tiles">
        <KpiTile :label="words.loanPage.lent" :value="formatMoney(loan.amount)" :caption="outcome" :to="null" data-testid="loan-amount">
          <template #value><MoneyText :cents="loan.amount" /></template>
        </KpiTile>
      </DashboardGrid>
      <AppCard :title="words.loanPage.details" data-testid="loan-details">
        <FactGrid :facts="facts" text class="px-4 pt-3 pb-4 sm:px-5" />
      </AppCard>
      <AppCard :title="words.loanPage.repayments" :subtitle="words.loanPage.repaymentsSubtitle" data-testid="loan-repayments">
        <EmptyState v-if="loan.repayments.length === 0" line :title="words.loanPage.noRepayments" />
        <ul v-else class="row-list near-figures flex flex-col py-2">
          <li v-for="(share, place) in loan.repayments" :key="place" class="border-t border-default first:border-t-0">
            <ListRow :to="transactionLink(share.payment)" :title="dayLabel(share.repaidOn)" :caption="share.payment.description || share.payment.counterparty" data-testid="loan-repayment-open">
              <template #amount><MoneyText :cents="share.applied" /></template>
            </ListRow>
          </li>
        </ul>
      </AppCard>
    </template>
  </DetailsPage>
</template>
