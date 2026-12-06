<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import UButton from '@nuxt/ui/components/Button.vue'

import { listedTransactions } from '../domain/listedTransactions'
import type { ListedTransaction } from '../domain/listedTransactions'
import { TRANSACTIONS_ROUTE } from '../domain/transactionLinks'
import { paymentTax, tradeEffect } from '../domain/transactionEffect'
import TransactionLots from './TransactionLots.vue'
import TransactionTax from './TransactionTax.vue'
import { transactionLine, transactionName } from './transactionLine'
import { editTransactionLink, transactionNamed } from './transactionPages'
import { words } from './words'
import { accountLink } from '../../accounts/presentation/accountLinks'
import { holdingLink } from '../../holdings/presentation/holdingLinks'
import { usePortfolio } from '../../holdings/presentation/usePortfolio'
import { RECORD_NOTES_OF_EVERY_LANGUAGE } from '../../imports/application/recordNotes'
import { useTaxShown } from '../../tax/presentation/useTaxShown'
import { useInvestmentsBooks } from '../../workbook/application/investmentsStore'
import type { Instrument } from '../../workbook/domain/instrument'
import type { InvestmentAccount } from '../../workbook/domain/investmentAccount'
import { hasTransactions } from '../../workbook/domain/investmentBook'
import { dayLabel } from '../../../../shared/calendar/dayLabel'
import { formatMoney } from '../../../../shared/money/moneyFormat'
import AppCard from '../../../../shared/ui/AppCard.vue'
import DashboardGrid from '../../../../shared/ui/DashboardGrid.vue'
import DetailsPage from '../../../../shared/ui/DetailsPage.vue'
import FactGrid from '../../../../shared/ui/FactGrid.vue'
import type { Fact } from '../../../../shared/ui/FactGrid.vue'
import KpiTile from '../../../../shared/ui/KpiTile.vue'
import MoneyText from '../../../../shared/ui/MoneyText.vue'
import { detailsStateOf } from '../../../../shared/ui/detailsPage'

/**
 * One record of what happened: what it moved, its holding and account with links to their pages, its day and note, then what a
 * buy or a sale did to the holding's lots, and the tax of a sale or a payment once the tax shows. Edit opens its edit page.
 */
const { state } = useInvestmentsBooks()
const { sources } = usePortfolio()
const route = useRoute()
const taxShown = useTaxShown()

const entry = computed((): ListedTransaction | null => (sources.value === null ? null : transactionNamed(listedTransactions(sources.value.book, sources.value.rates), route.query)))
/** A file with records waits for this browser's prices and rates, which the record's euros need. */
const waiting = computed(() => state.workbook !== null && hasTransactions(state.workbook.book) && sources.value === null)
const pageState = computed(() => (waiting.value ? 'opening' : detailsStateOf(state, entry.value !== null)))
const back = { to: TRANSACTIONS_ROUTE, label: words.allTransactions }
const missing = { title: words.page.title, line: words.page.missing, icon: 'i-lucide-arrow-left-right' }

const line = computed(() => (entry.value === null ? null : transactionLine(entry.value)))
const description = computed(() => (line.value === null ? '' : [line.value.subject, line.value.account].filter((part) => part !== '').join(' · ')))

function holdingFact(label: string, instrument: Instrument): Fact {
  return { label, value: instrument.name, links: [{ text: instrument.name, to: holdingLink(instrument) }] }
}

function accountFact(label: string, account: InvestmentAccount): Fact {
  return { label, value: account.name, links: [{ text: account.name, to: accountLink(account) }] }
}

/** The holdings and accounts the record names, each a link to its page. */
function namedFacts(shown: ListedTransaction): Fact[] {
  switch (shown.kind) {
    case 'trade':
      return [holdingFact(words.fields.holding, shown.instrument), accountFact(words.fields.account, shown.account)]
    case 'split':
    case 'price':
      return [holdingFact(words.fields.holding, shown.instrument)]
    case 'income':
      return [...(shown.instrument === null ? [] : [holdingFact(words.fields.holding, shown.instrument)]), accountFact(words.fields.account, shown.account)]
    case 'cash-movement':
    case 'exchange':
      return [accountFact(words.fields.account, shown.account)]
    case 'transfer':
      return [...(shown.instrument === null ? [] : [holdingFact(words.fields.holding, shown.instrument)]), accountFact(words.fields.from, shown.from), accountFact(words.fields.to, shown.to)]
    case 'spin-off':
      return [holdingFact(words.fields.parent, shown.instrument), holdingFact(words.fields.received, shown.received)]
  }
}

const facts = computed((): Fact[] => {
  const shown = entry.value
  const said = line.value
  if (shown === null || said === null) return []
  return [
    { label: words.page.date, value: dayLabel(shown.record.date) },
    ...namedFacts(shown),
    ...(said.terms === '' || shown.kind === 'price' ? [] : [{ label: words.page.terms, value: said.terms }]),
    ...(said.moved === '' ? [] : [{ label: words.page.moved[shown.kind], value: said.moved }]),
    ...(said.foreign === '' ? [] : [{ label: words.page.foreign, value: said.foreign }]),
    ...(shown.record.note === '' ? [] : [{ label: words.fields.note, value: shown.record.note, wide: true }]),
  ]
})

const trade = computed(() => {
  const shown = entry.value
  const current = sources.value
  return shown?.kind !== 'trade' || current === null ? null : { shown, effect: tradeEffect(current.book, current.rates, shown.instrument, shown.record) }
})
const income = computed(() => {
  const shown = entry.value
  const current = sources.value
  return shown?.kind !== 'income' || current === null || !taxShown.value ? null : paymentTax(current.book, current.rates, RECORD_NOTES_OF_EVERY_LANGUAGE, shown.record)
})
</script>

<template>
  <DetailsPage :back="back" :state="pageState" :title="entry === null ? '' : transactionName(entry)" :description="description" :missing="missing" class="max-w-measure" data-testid="transaction-page">
    <template #actions>
      <UButton v-if="entry !== null" :to="editTransactionLink(entry)" :label="words.page.edit" icon="i-lucide-pencil" color="neutral" variant="outline" data-testid="transaction-page-edit" />
    </template>
    <template v-if="entry !== null && line !== null">
      <DashboardGrid v-if="line.euros !== null" layout="tiles">
        <KpiTile :label="line.kind" :value="formatMoney(line.euros)" :to="null" data-testid="transaction-amount">
          <template #value>
            <MoneyText :cents="line.euros" v-bind="line.flows ? { tone: 'flow' } : { sign: 'magnitude' }" />
          </template>
        </KpiTile>
      </DashboardGrid>
      <AppCard :title="words.page.details" data-testid="transaction-details">
        <FactGrid :facts="facts" text class="px-4 pt-3 pb-4 sm:px-5" />
      </AppCard>
      <TransactionLots v-if="trade !== null" :trade="trade.shown.record" :instrument="trade.shown.instrument" :effect="trade.effect" :tax-shown="taxShown" />
      <TransactionTax v-if="taxShown && (income !== null || trade?.effect.figures.tax)" :sale="trade?.effect.figures.tax ?? null" :payment="income" />
    </template>
  </DetailsPage>
</template>
