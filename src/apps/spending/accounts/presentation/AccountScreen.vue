<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import UButton from '@nuxt/ui/components/Button.vue'

import AccountMoneyText from './AccountMoneyText.vue'
import { euroLine } from './euroLine'
import { words } from './words'
import { accountBalance } from '../domain/accountBalance'
import EntriesCard from '../../entries/presentation/EntriesCard.vue'
import { accountNamed, editAccountLink, SPENDING_ACCOUNTS_ROUTE } from '../../overview/presentation/spendingLinks'
import { accountOnDay, entriesNewestFirst } from '../../rates/domain/euroRows'
import { everydayRates } from '../../../../shared/rates/domain/ratesState'
import { useRates } from '../../../../shared/rates/application/pageRates'
import { words as rateWords } from '../../rates/presentation/words'
import { words as screenWords } from '../../screenWords'
import { useSpendingBooks } from '../../workbook/application/spendingStore'
import { addDays, daysBetween, today } from '../../../../shared/calendar/civilDate'
import { sourceOfDay } from '../../workbook/domain/account'
import { sourceTallies } from '../domain/sourceTallies'
import ChangeListCard from '../../../../shared/ui/ChangeListCard.vue'
import type { ChangeLine } from '../../../../shared/ui/ChangeListCard.vue'
import type { RowOrigin } from '../../../../shared/app/accountSource'
import { plural } from '../../../../shared/text/translation'
import { dayLabel, daySpanInText } from '../../../../shared/calendar/dayLabel'
import { capitalised } from '../../../../shared/text/capitalised'
import AppCard from '../../../../shared/ui/AppCard.vue'
import DashboardGrid from '../../../../shared/ui/DashboardGrid.vue'
import KpiTile from '../../../../shared/ui/KpiTile.vue'
import DetailsPage from '../../../../shared/ui/DetailsPage.vue'
import { detailsStateOf } from '../../../../shared/ui/detailsPage'
import SparkLine from '../../../../shared/ui/SparkLine.vue'
import { formatAccountMoney } from '../../../../shared/money/moneyFormat'

/** One account: what it holds today, in euros too for a foreign one, its balance over the last 90 days, and its entries newest first, each opening the entry's page and, while a key is kept, taking a receipt photo to the chat. */
const { state } = useSpendingBooks()
const rates = useRates()
const route = useRoute()
const router = useRouter()
const day = today()

/** How many days back the balance line reaches, today included. */
const TREND_DAYS = 90

const account = computed(() => (state.workbook === null ? null : accountNamed(state.workbook.accounts, route.query.account)))
const transactions = computed(() => state.workbook?.transactions ?? [])

const onDay = computed(() => (account.value === null ? null : accountOnDay(account.value, transactions.value, day, everydayRates(rates.value))))
const pageState = computed(() => detailsStateOf(state, account.value !== null && onDay.value !== null))
const missing = { title: screenWords.account, line: words.missing, icon: 'i-lucide-landmark' }
const euro = computed(() => (onDay.value === null ? null : euroLine(onDay.value, rates.value, day)))
const balanceCaption = computed(() => {
  if (euro.value === null) return ''
  if (euro.value.euros === '') return euro.value.caption === '' ? rateWords.failed : euro.value.caption
  return `${euro.value.euros} · ${euro.value.caption}`
})

/** The origins in the order a source line counts them. */
const ORIGINS: readonly RowOrigin[] = ['automation', 'provider-file', 'by-hand']

const description = computed(() => {
  const shown = account.value
  if (shown === null) return ''
  return [words.kinds[shown.kind], shown.bank ?? '', shown.currency, shown.iban, words.rowsFrom[sourceOfDay(shown, today())], shown.closed ? words.closed : '']
    .filter((part) => part !== '')
    .join(' · ')
})

const trendFrom = computed(() => {
  const shown = account.value
  if (shown === null) return day
  const start = addDays(day, 1 - TREND_DAYS)
  return shown.openedOn > start ? shown.openedOn : start
})
const trend = computed(() => {
  const shown = account.value
  if (shown === null || trendFrom.value > day) return []
  return Array.from({ length: daysBetween(trendFrom.value, day) + 1 }, (_, offset) => accountBalance(shown, transactions.value, addDays(trendFrom.value, offset)))
})

const rows = computed(() => {
  const book = state.workbook
  const shown = account.value
  if (book === null || shown === null) return []
  return entriesNewestFirst({ accounts: [shown], transactions: book.transactions, items: book.items }, everydayRates(rates.value)).map((row) => ({ kind: 'entry' as const, row }))
})

/** One line for each source of the account's rows, with its days and how many rows each origin brought on them. */
const sourceLines = computed((): readonly ChangeLine[] => {
  const shown = account.value
  if (shown === null) return []
  return sourceTallies(shown, transactions.value).map(({ period, to, counts }, place) => {
    const from = period.from ?? shown.openedOn
    const span = to === null ? words.sources.onwards(dayLabel(from)) : capitalised(daySpanInText({ from, to }))
    const brought = ORIGINS.filter((origin) => counts[origin] > 0).map((origin) => plural(words.sources.counts[origin](counts[origin]), counts[origin]))
    const title = words.rowsFrom[period.source]
    return { key: String(place), title, label: `${title}, ${span}`, detail: [span, ...(brought.length === 0 ? [words.sources.noRows] : brought)].join(' · ') }
  })
})

/** Opens the edit page at the period whose Change was pressed, the start day for the first. */
function changePeriod(period: number): void {
  if (account.value !== null) void router.push(editAccountLink(account.value, period))
}
</script>

<template>
  <DetailsPage :back="{ to: SPENDING_ACCOUNTS_ROUTE, label: words.allAccounts }" :state="pageState" :title="account?.name ?? ''" :description="description" :missing="missing" class="max-w-measure">
    <template #actions>
      <UButton v-if="account !== null" :to="editAccountLink(account)" :label="words.edit" icon="i-lucide-pencil" color="neutral" variant="outline" data-testid="spending-account-edit" />
    </template>
    <template v-if="account !== null && onDay !== null">
      <DashboardGrid layout="tiles">
        <KpiTile :label="words.balanceToday" :value="formatAccountMoney(onDay.balance, account.currency)" :caption="balanceCaption" :to="null" data-testid="spending-account-balance-today">
          <template #value>
            <AccountMoneyText :cents="onDay.balance" :currency="account.currency" tone="balance" />
          </template>
        </KpiTile>
      </DashboardGrid>
      <AppCard
        v-if="trend.length > 1"
        :title="words.trend.title"
        :subtitle="trendFrom === account.openedOn ? words.trend.sinceOpened(account.openedOn) : words.trend.lastDays"
        class="pb-4"
        data-testid="spending-account-trend"
      >
        <div class="px-4 sm:px-5">
          <SparkLine :points="trend" fill :height="56" zero-line />
        </div>
      </AppCard>
      <ChangeListCard
        v-if="account.kind !== 'cash'"
        :title="words.sources.title"
        :subtitle="words.sources.subtitle"
        :lines="sourceLines"
        :empty="words.sources.empty"
        :can-add="false"
        collapse-id="spending-account-sources"
        data-testid="spending-account-sources-card"
        @change="changePeriod(Number($event))"
      />
      <EntriesCard :lines="rows" :title="words.entries" :empty="words.noEntries" :show-account="false" data-testid="spending-account-entries" />
    </template>
  </DetailsPage>
</template>
