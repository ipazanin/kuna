<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import UButton from '@nuxt/ui/components/Button.vue'

import { accountFigures } from '../domain/accountFigures'
import { accountNamed, ACCOUNTS_LINK, editAccountLink } from './accountLinks'
import { intakeLine } from './accountIntake'
import { words } from './words'
import { holdingLink } from '../../holdings/presentation/holdingLinks'
import { QUANTITY_PLACES } from '../../holdings/presentation/holdingText'
import { usePortfolio } from '../../holdings/presentation/usePortfolio'
import { accountSources } from '../../imports/domain/accountIntake'
import { ibkrMailReader } from '../../mail/domain/ibkrFlexRecipe'
import { listedTransactions, passesFilter } from '../../transactions/domain/listedTransactions'
import { transactionLine } from '../../transactions/presentation/transactionLine'
import TransactionRows from '../../transactions/presentation/TransactionRows.vue'
import { words as transactionWords } from '../../transactions/presentation/words'
import { useInvestmentsBooks } from '../../workbook/application/investmentsStore'
import { hasTransactions } from '../../workbook/domain/investmentBook'
import { EURO } from '../../../../shared/money/currencyCode'
import { formatCurrencyAmount, formatMoney, formatQuantity } from '../../../../shared/money/moneyFormat'
import AppCard from '../../../../shared/ui/AppCard.vue'
import DashboardGrid from '../../../../shared/ui/DashboardGrid.vue'
import DetailsPage from '../../../../shared/ui/DetailsPage.vue'
import EmptyState from '../../../../shared/ui/EmptyState.vue'
import FactGrid from '../../../../shared/ui/FactGrid.vue'
import type { Fact } from '../../../../shared/ui/FactGrid.vue'
import KpiTile from '../../../../shared/ui/KpiTile.vue'
import ListRow from '../../../../shared/ui/ListRow.vue'
import MoneyText from '../../../../shared/ui/MoneyText.vue'
import { detailsStateOf } from '../../../../shared/ui/detailsPage'

/**
 * One account at a broker: what it is worth, where its rows come from, the holdings and the cash it holds, and its transactions,
 * newest first, each opening its page. Edit opens its edit page.
 */
const { state } = useInvestmentsBooks()
const { sources, figures } = usePortfolio()
const route = useRoute()

const account = computed(() => (state.workbook === null ? null : accountNamed(state.workbook.book.accounts, route.query.account)))
/** A file with records waits for this browser's prices and rates, which the account's value needs. */
const waiting = computed(() => state.workbook !== null && hasTransactions(state.workbook.book) && (sources.value === null || figures.value === null))
const pageState = computed(() => (waiting.value ? 'opening' : detailsStateOf(state, account.value !== null)))
const back = { to: ACCOUNTS_LINK, label: words.page.allAccounts }
const missing = { title: words.page.title, line: words.page.missing, icon: 'i-lucide-wallet' }

const held = computed(() => (account.value === null || sources.value === null || figures.value === null ? null : accountFigures(figures.value, sources.value, account.value.id)))

const facts = computed((): Fact[] => {
  const shown = account.value
  const book = state.workbook?.book
  if (shown === null || book === undefined) return []
  return [
    { label: words.page.rowsFrom, value: intakeLine(accountSources(book).get(shown.id) ?? [], ibkrMailReader(book)?.on === true), wide: true },
    ...(shown.note === '' ? [] : [{ label: words.page.note, value: shown.note, wide: true }]),
  ]
})

const cash = computed((): Fact[] =>
  (held.value?.cash ?? []).map((balance) => ({
    label: balance.currency,
    value: formatCurrencyAmount(balance.balance, balance.currency),
    ...(balance.value === null || balance.currency === EURO ? {} : { caption: formatMoney(balance.value) }),
  })),
)

const records = computed(() => {
  const shown = account.value
  const current = sources.value
  if (shown === null || current === null) return []
  return listedTransactions(current.book, current.rates)
    .filter((entry) => passesFilter(entry, { kind: null, account: shown.id, instrument: null }))
    .map((entry) => ({ entry, line: transactionLine(entry) }))
})
</script>

<template>
  <DetailsPage :back="back" :state="pageState" :title="account?.name ?? ''" :description="words.page.kind" :missing="missing" class="max-w-measure" data-testid="investments-account-page">
    <template #actions>
      <UButton v-if="account !== null" :to="editAccountLink(account)" :label="words.page.edit" icon="i-lucide-pencil" color="neutral" variant="outline" data-testid="account-page-edit" />
    </template>
    <template v-if="account !== null">
      <DashboardGrid v-if="held !== null" layout="tiles">
        <KpiTile :label="words.page.value" :value="formatMoney(held.value)" v-bind="held.partial ? { caption: words.page.partial } : {}" :to="null" data-testid="account-value" />
      </DashboardGrid>
      <AppCard :title="words.page.details" data-testid="account-details">
        <FactGrid :facts="facts" text class="px-4 pt-3 pb-4 sm:px-5" />
      </AppCard>
      <AppCard :title="words.page.holdings" data-testid="account-holdings">
        <ul v-if="held !== null && held.holdings.length > 0" class="near-figures flex flex-col py-2">
          <li v-for="line in held.holdings" :key="line.holding.instrument.id" class="border-t border-default first:border-t-0">
            <ListRow
              :to="holdingLink(line.holding.instrument)"
              :title="line.holding.instrument.name"
              :caption="transactionWords.lines.units(formatQuantity(line.units, QUANTITY_PLACES))"
              data-testid="account-holding"
            >
              <template #amount>
                <MoneyText v-if="line.value !== null" :cents="line.value" />
                <span v-else class="figure text-muted">{{ words.page.noPrice }}</span>
              </template>
            </ListRow>
          </li>
        </ul>
        <EmptyState v-else line :title="words.page.noHoldings" />
      </AppCard>
      <AppCard v-if="cash.length > 0" :title="words.page.cash" data-testid="account-cash">
        <FactGrid :facts="cash" class="px-4 pt-3 pb-4 sm:px-5" />
      </AppCard>
      <AppCard :title="transactionWords.title" :subtitle="transactionWords.newestFirst" data-testid="account-transactions">
        <TransactionRows v-if="records.length > 0" :records="records" :label="transactionWords.title" :show-account="false" month-heading="h3" />
        <EmptyState v-else line :title="words.page.noTransactions" />
      </AppCard>
    </template>
  </DetailsPage>
</template>
