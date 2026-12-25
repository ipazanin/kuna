<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import UButton from '@nuxt/ui/components/Button.vue'

import { COMPANY_ACCOUNTS_ROUTE, accountCopyNamed, accountSlugNamed, editAccountLink, newAccountLink } from './accountLinks'
import { unreadAccounts } from '../domain/accountDrafts'
import { SOURCE_NAMES } from '../application/sourcesInWords'
import { unreadInWords } from './unreadInWords'
import { words } from './words'
import { accountRowsDrill, bankRowCount, dayBalances, latestBalances } from '../../cash/domain/balances'
import { useFilters } from '../../filters/application/filterStore'
import LatestRowsCard from '../../overview/presentation/LatestRowsCard.vue'
import { useFilteredLedger } from '../../transactions/application/useFilteredLedger'
import { useDisplayNames } from '../../workbook/application/useDisplayNames'
import { useWorkbook } from '../../workbook/application/workbookStore'
import { sourceTallies } from '../../workbook/domain/accountSources'
import type { Account } from '../../workbook/domain/workbook'
import type { RowOrigin } from '../../../../shared/app/accountSource'
import { sourceOn } from '../../../../shared/app/accountSource'
import { addDays, today } from '../../../../shared/calendar/civilDate'
import { dayLabel, daySpanInText } from '../../../../shared/calendar/dayLabel'
import { capitalised } from '../../../../shared/text/capitalised'
import { groupedIban } from '../../../../shared/text/iban'
import { formatMoney } from '../../../../shared/money/moneyFormat'
import { NO_RECORDS } from '../../../../shared/storage/domain/recordsRead'
import { plural } from '../../../../shared/text/translation'
import AppCard from '../../../../shared/ui/AppCard.vue'
import ChangeListCard from '../../../../shared/ui/ChangeListCard.vue'
import type { ChangeLine } from '../../../../shared/ui/ChangeListCard.vue'
import DashboardGrid from '../../../../shared/ui/DashboardGrid.vue'
import DetailsPage from '../../../../shared/ui/DetailsPage.vue'
import FactGrid from '../../../../shared/ui/FactGrid.vue'
import type { Fact } from '../../../../shared/ui/FactGrid.vue'
import KpiTile from '../../../../shared/ui/KpiTile.vue'
import MoneyText from '../../../../shared/ui/MoneyText.vue'
import NoteLine from '../../../../shared/ui/NoteLine.vue'
import { detailsStateOf } from '../../../../shared/ui/detailsPage'

/**
 * One bank account: the balance of its newest row with its line over the last 90 days, its bank, IBAN and currency, where its rows
 * come from on which days with how many each source brought, and the rows the bank booked last on it with a link to all of them on
 * Transactions. Edit opens its edit page, and an account only the ledger names is added from here. An account the books do not
 * read says why in a warning, lists the details its row on the tab gives and shows a balance only while its rows still count in cash.
 */
const { state } = useWorkbook()
const ledger = useFilteredLedger()
const names = useDisplayNames()
const { drillLocation } = useFilters()
const route = useRoute()
const router = useRouter()
const day = today()

/** How many days back the balance line reaches, today included. */
const TREND_DAYS = 90

/** The origins in the order a source line counts them. */
const ORIGINS: readonly RowOrigin[] = ['automation', 'provider-file', 'by-hand']

const slug = computed(() => accountSlugNamed(route.query.account))
/** Which of the accounts that share the short name the page shows. */
const copy = computed(() => accountCopyNamed(route.query.copy))
/** The short name as the books and the ledger's rows read it, which they give the first account that has it, or null for a later one. */
const readSlug = computed(() => (copy.value > 1 ? null : slug.value))
const account = computed(() => state.workbook?.accounts.find((candidate) => candidate.slug === readSlug.value) ?? null)
const balance = computed(() => (state.workbook === null ? null : (latestBalances(state.workbook).accounts.find((candidate) => candidate.account === readSlug.value) ?? null)))
/** An account the accounts tab holds that the books cannot read, which its edit page opens to fix. */
const unread = computed(() => (account.value === null ? (unreadAccounts(state.records?.accounts ?? NO_RECORDS).find((row) => row.slug === slug.value && row.copy === copy.value) ?? null) : null))
const pageState = computed(() => detailsStateOf(state, slug.value !== null && (account.value !== null || balance.value !== null || unread.value !== null)))
const missing = { title: words.account, line: words.missing, description: words.missingHelp, icon: 'i-lucide-landmark' }
/** Why the books do not read the account the tab holds, or null for one they read. */
const unreadReason = computed(() => (unread.value === null ? null : unreadInWords(unread.value.problem)))

/** Where its rows come from today and whether it is closed, or the IBAN of an account the books do not read. */
const description = computed(() => {
  const shown = account.value
  const row = unread.value
  if (row !== null) return row.iban === '' ? '' : words.ibanEnding(row.iban)
  if (shown === null) return words.notOnTab
  const source = sourceOn(shown.sources, day)
  return [source === null ? '' : SOURCE_NAMES[source], balance.value?.closed ? words.closed : ''].filter((part) => part !== '').join(' · ')
})

/** The account's bank, IBAN, currency and short name, from the books or, for one they do not read, from its row on the tab. */
function factsOf(shown: Pick<Account, 'slug' | 'label' | 'iban' | 'currency' | 'bank'>): Fact[] {
  return [
    ...(shown.bank === '' ? [] : [{ label: words.page.bank, value: shown.bank }]),
    ...(shown.iban === '' ? [] : [{ label: words.page.iban, value: groupedIban(shown.iban) }]),
    { label: words.page.currency, value: shown.currency || (state.workbook?.settings.currency ?? '') },
    ...((shown.label ?? '') === '' ? [] : [{ label: words.page.name, value: shown.slug }]),
  ]
}

const described = computed(() => account.value ?? unread.value)
const facts = computed(() => (described.value === null ? [] : factsOf(described.value)))

const trendFrom = addDays(day, 1 - TREND_DAYS)
const trend = computed(() => (state.workbook === null || readSlug.value === null ? [] : dayBalances(state.workbook, readSlug.value, trendFrom, day)))

/** One line for each source of the account's rows, with its days and how many rows each origin brought on them. */
const sourceLines = computed((): readonly ChangeLine[] => {
  const shown = account.value
  if (shown === null || state.workbook === null) return []
  return sourceTallies(shown, state.workbook.transactions).map(({ period, to, counts }, place) => {
    const { from } = period
    const span =
      from === null ? (to === null ? words.sources.fromStart : words.sources.until(dayLabel(to))) : to === null ? words.sources.onwards(dayLabel(from)) : capitalised(daySpanInText({ from, to }))
    const brought = ORIGINS.filter((origin) => counts[origin] > 0).map((origin) => plural(words.sources.counts[origin](counts[origin]), counts[origin]))
    const title = SOURCE_NAMES[period.source]
    return { key: String(place), title, label: `${title}, ${span}`, detail: [span, ...(brought.length === 0 ? [words.sources.noRows] : brought)].join(' · ') }
  })
})

const booked = computed(() => (state.workbook === null ? [] : state.workbook.transactions.filter((row) => row.account === readSlug.value)))
/** The way to every row the bank booked on it, which stays while its balance counts in no cash. */
const allRows = computed(() => {
  if (readSlug.value === null || booked.value.length === 0) return null
  const count = bankRowCount(booked.value)
  return { to: drillLocation(accountRowsDrill([readSlug.value])), label: plural(words.rows.all(count), count) }
})

/** Opens the edit page at the source whose Change was pressed. */
function changePeriod(period: number): void {
  if (slug.value !== null) void router.push(editAccountLink(slug.value, period, copy.value))
}
</script>

<template>
  <DetailsPage
    :back="{ to: COMPANY_ACCOUNTS_ROUTE, label: words.allAccounts }"
    :state="pageState"
    :title="slug === null ? '' : unread?.label || names.account(slug)"
    :description="description"
    :missing="missing"
    class="max-w-measure"
    data-testid="company-account-page"
  >
    <template #actions>
      <UButton
        v-if="slug !== null && (account !== null || unread !== null)"
        :to="editAccountLink(slug, null, copy)"
        :label="words.edit"
        icon="i-lucide-pencil"
        color="neutral"
        variant="outline"
        data-testid="company-account-edit"
      />
      <UButton v-else-if="slug !== null" :to="newAccountLink(slug)" :label="words.addThis" icon="i-lucide-plus" color="neutral" variant="outline" data-testid="company-account-edit" />
    </template>
    <NoteLine v-if="unreadReason !== null" tone="warning" size="body" data-testid="company-account-unread">{{ unreadReason }}</NoteLine>
    <DashboardGrid v-if="balance !== null || unread === null" layout="tiles">
      <KpiTile
        :label="words.balance"
        :value="balance === null ? words.noRows : formatMoney(balance.balance.amount)"
        :caption="balance === null ? '' : plural(words.asOf(dayLabel(balance.asOf), balance.transactionCount), balance.transactionCount)"
        :definition="words.trendDefinition"
        v-bind="trend.length > 1 ? { trend } : {}"
        :to="null"
        data-testid="company-account-balance-today"
      >
        <template #value>
          <MoneyText v-if="balance !== null" :cents="balance.balance.amount" tone="balance" />
          <span v-else class="block type-body font-normal">{{ words.noRows }}</span>
        </template>
      </KpiTile>
    </DashboardGrid>
    <AppCard v-if="described !== null" :title="words.details" data-testid="company-account-details-card">
      <FactGrid :facts="facts" text class="px-4 pb-4 sm:px-5" />
    </AppCard>
    <ChangeListCard
      v-if="account !== null"
      :title="words.sources.title"
      :subtitle="words.sources.subtitle"
      :lines="sourceLines"
      :empty="words.sources.empty"
      :can-add="false"
      collapse-id="company-account-sources"
      data-testid="company-account-sources-card"
      @change="changePeriod(Number($event))"
    />
    <LatestRowsCard
      v-if="ledger !== null && allRows !== null"
      :booked="booked"
      :names="names"
      :subtitle="words.rows.subtitle"
      :all="allRows"
      :show-account="false"
      data-testid="company-account-rows"
    />
  </DetailsPage>
</template>
