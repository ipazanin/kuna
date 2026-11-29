<script setup lang="ts">
import { computed, ref } from 'vue'
import UButton from '@nuxt/ui/components/Button.vue'
import UIcon from '@nuxt/ui/components/Icon.vue'

import AccountDialog from './AccountDialog.vue'
import { accountLink } from './accountLinks'
import { SOURCE_NAMES } from './sourcesInWords'
import { words } from './words'
import { latestBalances } from '../../cash/domain/balances'
import type { AccountBalance } from '../../cash/domain/balances'
import { words as overviewWords } from '../../overview/presentation/words'
import { useDisplayNames } from '../../workbook/application/useDisplayNames'
import { useWorkbook } from '../../workbook/application/workbookStore'
import type { Account } from '../../workbook/domain/workbook'
import { sourceOn } from '../../../../shared/app/accountSource'
import { today } from '../../../../shared/calendar/civilDate'
import { NO_RECORDS, storedOf } from '../../../../shared/storage/domain/recordsRead'
import { slugOf } from '../../../../shared/storage/domain/storedFields'
import { dayLabel } from '../../../../shared/calendar/dayLabel'
import { roomAtLeast } from '../../../../shared/layout/pageRoom'
import { formatMoney } from '../../../../shared/money/moneyFormat'
import AppCard from '../../../../shared/ui/AppCard.vue'
import DashboardGrid from '../../../../shared/ui/DashboardGrid.vue'
import DrillLink from '../../../../shared/ui/DrillLink.vue'
import EmptyState from '../../../../shared/ui/EmptyState.vue'
import FigureTable from '../../../../shared/ui/FigureTable.vue'
import KpiTile from '../../../../shared/ui/KpiTile.vue'
import ListRow from '../../../../shared/ui/ListRow.vue'
import MoneyText from '../../../../shared/ui/MoneyText.vue'
import PageHeader from '../../../../shared/ui/PageHeader.vue'
import RecordRow from '../../../../shared/ui/RecordRow.vue'
import ScreenSkeleton from '../../../../shared/ui/ScreenSkeleton.vue'

/**
 * Every bank account of the company with the balance of its newest row: the ones the books read in the accounts tab's order, then any
 * the ledger names that the tab does not hold, then any the tab holds that the books cannot read, so each can be fixed. Closed accounts
 * come last. From 42rem they are one table with Closed as a group of its rows, and below it a card each.
 */
const { state } = useWorkbook()
const names = useDisplayNames()
const day = today()

const balances = computed(() => (state.workbook === null ? null : latestBalances(state.workbook.transactions)))

interface AccountLine {
  readonly slug: string
  readonly name: string
  readonly details: readonly string[]
  readonly balance: AccountBalance | null
}

/** The account's bank, its currency and where its rows come from today. */
function detailsOf(account: Account, booksCurrency: string): readonly string[] {
  const source = sourceOn(account.sources, day)
  return [account.bank, account.currency || booksCurrency, source === null ? '' : SOURCE_NAMES[source]].filter((part) => part !== '')
}

const lines = computed((): readonly AccountLine[] => {
  const book = state.workbook
  if (book === null || balances.value === null) return []
  const byAccount = new Map(balances.value.accounts.map((balance) => [balance.account, balance]))
  const listed = new Set([...book.accounts.map((account) => account.slug), ...byAccount.keys()])
  const unread = [...new Set(storedOf(state.records?.accounts ?? NO_RECORDS).map(({ fields }) => slugOf(fields.account)))].filter((slug) => slug !== '' && !listed.has(slug))
  const onTab = new Set(book.accounts.map((account) => account.slug))
  const line = (slug: string, details: readonly string[]): AccountLine => ({ slug, name: names.value.account(slug), details, balance: byAccount.get(slug) ?? null })
  return [
    ...book.accounts.map((account) => line(account.slug, detailsOf(account, book.settings.currency))),
    ...[...byAccount.keys()].filter((slug) => !onTab.has(slug)).map((slug) => line(slug, [words.notOnTab])),
    ...unread.map((slug) => line(slug, [words.notRead])),
  ]
})

const open = computed(() => lines.value.filter((line) => line.balance?.closed !== true))
const closed = computed(() => lines.value.filter((line) => line.balance?.closed === true))

const table = roomAtLeast(42)
const adding = ref(false)
</script>

<template>
  <section class="flex max-w-measure flex-col gap-6">
    <PageHeader :title="words.title" :description="words.description">
      <template v-if="state.workbook !== null" #actions>
        <UButton :label="words.add" icon="i-lucide-plus" data-testid="company-add-account" @click="adding = true" />
      </template>
    </PageHeader>
    <ScreenSkeleton v-if="state.workbook === null && state.status === 'opening'" :heading="false" :cards="2" data-testid="company-accounts-loading" />
    <EmptyState
      v-else-if="state.workbook !== null && lines.length === 0"
      icon="i-lucide-landmark"
      :title="words.noAccounts"
      :description="words.noAccountsDescription"
      data-testid="company-accounts-empty"
    >
      <template #actions>
        <UButton :label="words.add" icon="i-lucide-plus" @click="adding = true" />
      </template>
    </EmptyState>
    <template v-else-if="state.workbook !== null && balances !== null">
      <DashboardGrid v-if="balances.accounts.length > 0" layout="tiles">
        <KpiTile
          :label="overviewWords.tiles.cashOnHand"
          :value="formatMoney(balances.cashOnHand.amount)"
          :definition="overviewWords.tiles.cashDefinition"
          :to="null"
          data-testid="company-accounts-cash"
        >
          <template #value>
            <MoneyText :cents="balances.cashOnHand.amount" tone="balance" />
          </template>
        </KpiTile>
      </DashboardGrid>
      <AppCard v-if="table" data-testid="company-accounts-list">
        <FigureTable class="px-1 py-2 sm:px-2" :label="words.title">
          <thead>
            <tr>
              <th scope="col" class="text-start">{{ words.columns.account }}</th>
              <th scope="col" class="text-start">{{ words.columns.details }}</th>
              <th scope="col" class="text-end">{{ words.columns.asOf }}</th>
              <th scope="col" class="text-end">{{ words.columns.balance }}</th>
            </tr>
          </thead>
          <tbody v-for="group in [open, closed]" :key="group === open ? 'open' : 'closed'" :data-testid="group === open ? undefined : 'company-closed-accounts'">
            <tr v-if="group === closed && group.length > 0" class="group-row">
              <th scope="rowgroup" colspan="4" class="text-start">{{ words.closedAccounts }}</th>
            </tr>
            <RecordRow v-for="line in group" :key="line.slug" :to="accountLink(line.slug)" data-testid="company-account-row">
              <th scope="row" class="cell-wraps text-start align-top font-normal">
                <DrillLink :to="accountLink(line.slug)" class="inline-flex items-center gap-1" :class="group === closed ? 'text-muted' : 'text-highlighted'">
                  <span>{{ line.name }}</span
                  ><UIcon name="i-lucide-chevron-right" class="size-4 shrink-0 text-muted" aria-hidden="true" />
                </DrillLink>
              </th>
              <td class="cell-wraps align-top text-toned" data-testid="company-account-details">{{ line.details.join(' · ') }}</td>
              <td class="text-end align-top text-toned">{{ line.balance === null ? '' : dayLabel(line.balance.asOf) }}</td>
              <td class="text-end align-top">
                <MoneyText v-if="line.balance !== null && group === closed" :cents="line.balance.balance.amount" class="text-muted" data-testid="company-account-balance" />
                <MoneyText v-else-if="line.balance !== null" :cents="line.balance.balance.amount" tone="balance" data-testid="company-account-balance" />
                <span v-else class="type-caption">{{ words.noRows }}</span>
              </td>
            </RecordRow>
          </tbody>
        </FigureTable>
      </AppCard>
      <template v-else>
        <AppCard
          v-for="group in [open, closed].filter((lines) => lines.length > 0)"
          :key="group === open ? 'open' : 'closed'"
          :title="group === open ? undefined : words.closedAccounts"
          :data-testid="group === open ? 'company-accounts-list' : 'company-closed-accounts'"
        >
          <ul class="flex flex-col py-2">
            <li v-for="line in group" :key="line.slug" class="border-t border-default first:border-t-0">
              <ListRow :to="accountLink(line.slug)" :title="line.name" :quiet="group === closed" data-testid="company-account-row">
                <template #amount>
                  <MoneyText v-if="line.balance !== null && group === closed" :cents="line.balance.balance.amount" class="text-muted" data-testid="company-account-balance" />
                  <MoneyText v-else-if="line.balance !== null" :cents="line.balance.balance.amount" tone="balance" data-testid="company-account-balance" />
                  <span v-else class="type-caption">{{ words.noRows }}</span>
                </template>
                <template #caption>
                  <span data-testid="company-account-details">
                    <template v-for="(part, place) in [...line.details, ...(line.balance === null ? [] : [dayLabel(line.balance.asOf)])]" :key="place">
                      <template v-if="place > 0"> · </template>
                      <span class="whitespace-nowrap">{{ part }}</span>
                    </template>
                  </span>
                </template>
              </ListRow>
            </li>
          </ul>
        </AppCard>
      </template>
    </template>
    <AccountDialog v-if="state.workbook !== null" v-model:open="adding" :account="null" />
  </section>
</template>
