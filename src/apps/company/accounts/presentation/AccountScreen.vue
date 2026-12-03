<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import UButton from '@nuxt/ui/components/Button.vue'

import AccountDialog from './AccountDialog.vue'
import { COMPANY_ACCOUNTS_ROUTE, accountLink, accountSlugNamed } from './accountLinks'
import { SOURCE_NAMES } from './sourcesInWords'
import { words } from './words'
import { dayBalances, latestBalances } from '../../cash/domain/balances'
import { useFilters } from '../../filters/application/filterStore'
import LatestRowsCard from '../../overview/presentation/LatestRowsCard.vue'
import { useFilteredLedger } from '../../transactions/application/useFilteredLedger'
import { useDisplayNames } from '../../workbook/application/useDisplayNames'
import { useWorkbook } from '../../workbook/application/workbookStore'
import { sourceTallies } from '../../workbook/domain/accountSources'
import type { RowOrigin } from '../../../../shared/app/accountSource'
import { sourceOn } from '../../../../shared/app/accountSource'
import { addDays, today } from '../../../../shared/calendar/civilDate'
import { dayLabel, daySpanInText } from '../../../../shared/calendar/dayLabel'
import { capitalised } from '../../../../shared/text/capitalised'
import { formatMoney } from '../../../../shared/money/moneyFormat'
import { NO_RECORDS, storedOf } from '../../../../shared/storage/domain/recordsRead'
import { slugOf } from '../../../../shared/storage/domain/storedFields'
import { plural } from '../../../../shared/text/translation'
import ChangeListCard from '../../../../shared/ui/ChangeListCard.vue'
import type { ChangeLine } from '../../../../shared/ui/ChangeListCard.vue'
import DashboardGrid from '../../../../shared/ui/DashboardGrid.vue'
import KpiTile from '../../../../shared/ui/KpiTile.vue'
import MoneyText from '../../../../shared/ui/MoneyText.vue'
import PageHeader from '../../../../shared/ui/PageHeader.vue'
import ScreenSkeleton from '../../../../shared/ui/ScreenSkeleton.vue'
import EmptyState from '../../../../shared/ui/EmptyState.vue'

/**
 * One bank account: the balance of its newest row with its line over the last 90 days, where its rows come from on which days with how
 * many each source brought, and the rows the bank booked last on it with a link to all of them on Transactions.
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
const account = computed(() => state.workbook?.accounts.find((candidate) => candidate.slug === slug.value) ?? null)
const balance = computed(() => (state.workbook === null ? null : (latestBalances(state.workbook.transactions).accounts.find((candidate) => candidate.account === slug.value) ?? null)))
/** An account the accounts tab holds that the books cannot read, which the dialog opens to fix. */
const unread = computed(() => account.value === null && storedOf(state.records?.accounts ?? NO_RECORDS).some(({ fields }) => slugOf(fields.account) === slug.value))
const found = computed(() => slug.value !== null && (account.value !== null || balance.value !== null || unread.value))

const description = computed(() => {
  const shown = account.value
  if (shown === null) return unread.value ? words.notRead : words.notOnTab
  const source = sourceOn(shown.sources, day)
  return [shown.bank, shown.currency || (state.workbook?.settings.currency ?? ''), shown.iban, source === null ? '' : SOURCE_NAMES[source], balance.value?.closed ? words.closed : '']
    .filter((part) => part !== '')
    .join(' · ')
})

const trendFrom = addDays(day, 1 - TREND_DAYS)
const trend = computed(() => (state.workbook === null || slug.value === null ? [] : dayBalances(state.workbook.transactions, slug.value, trendFrom, day)))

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

const booked = computed(() => (state.workbook === null ? [] : state.workbook.transactions.filter((row) => row.account === slug.value)))
const allRows = computed(() =>
  balance.value === null ? null : { to: drillLocation(balance.value.balance.drill), label: plural(words.rows.all(balance.value.transactionCount), balance.value.transactionCount) },
)

const editing = ref(false)
/** The place of the source whose Change opened the dialog, or null when Edit did. */
const changingPeriod = ref<number | null>(null)

function edit(period: number | null): void {
  changingPeriod.value = period
  editing.value = true
}

/** A rename moves the page to the account's new name, and a delete back to the list. */
function saved(renamed: string | null): void {
  if (renamed === null) void router.push(COMPANY_ACCOUNTS_ROUTE)
  else if (renamed !== slug.value) void router.replace(accountLink(renamed))
}
</script>

<template>
  <section class="flex max-w-measure flex-col gap-6">
    <UButton :to="COMPANY_ACCOUNTS_ROUTE" :label="words.allAccounts" icon="i-lucide-arrow-left" color="neutral" variant="link" class="-mb-4 self-start px-0" data-testid="company-back-to-accounts" />
    <template v-if="found && slug !== null">
      <PageHeader :title="names.account(slug)" :description="description">
        <template #actions>
          <UButton
            :label="account === null && !unread ? words.addThis : words.edit"
            :icon="account === null && !unread ? 'i-lucide-plus' : 'i-lucide-pencil'"
            color="neutral"
            variant="outline"
            data-testid="company-account-edit"
            @click="edit(null)"
          />
        </template>
      </PageHeader>
      <DashboardGrid layout="tiles">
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
      <ChangeListCard
        v-if="account !== null"
        :title="words.sources.title"
        :subtitle="words.sources.subtitle"
        :lines="sourceLines"
        :empty="words.sources.empty"
        :can-add="false"
        collapse-id="company-account-sources"
        data-testid="company-account-sources-card"
        @change="edit(Number($event))"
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
      <AccountDialog v-model:open="editing" :account="account" :starting-name="slug" v-bind="changingPeriod === null ? {} : { period: changingPeriod }" @saved="saved" />
    </template>
    <ScreenSkeleton v-else-if="state.workbook === null && state.status === 'opening'" data-testid="company-account-loading" />
    <template v-else-if="state.workbook !== null">
      <PageHeader :title="words.account" />
      <EmptyState icon="i-lucide-landmark" :title="words.missing" data-testid="company-account-missing">
        <template #actions>
          <UButton :to="COMPANY_ACCOUNTS_ROUTE" :label="words.allAccounts" color="neutral" variant="outline" />
        </template>
      </EmptyState>
    </template>
  </section>
</template>
