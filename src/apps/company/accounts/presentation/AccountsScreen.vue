<script setup lang="ts">
import { computed } from 'vue'
import UButton from '@nuxt/ui/components/Button.vue'
import UIcon from '@nuxt/ui/components/Icon.vue'

import { accountLink, newAccountLink } from './accountLinks'
import { SOURCE_NAMES } from './sourcesInWords'
import { words } from './words'
import { latestBalances } from '../../cash/domain/balances'
import CashLeftOutNote from '../../cash/presentation/CashLeftOutNote.vue'
import type { AccountBalance } from '../../cash/domain/balances'
import { unreadAccounts } from '../domain/accountDrafts'
import { words as bookWords } from '../../workbook/application/words'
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

const balances = computed(() => (state.workbook === null ? null : latestBalances(state.workbook)))

interface AccountLine {
  readonly slug: string
  /** Which of the stored accounts that share the short name this line opens, counting from 1. */
  readonly copy: number
  readonly name: string
  /** Short parts, such as the bank and the currency, each kept on one line. */
  readonly details: readonly string[]
  /** Why the books do not read the account, a sentence that wraps after the details, or null. */
  readonly problem: string | null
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
  const records = state.records?.accounts ?? NO_RECORDS
  const storedSlugs = new Set(storedOf(records).map(({ fields }) => slugOf(fields.account).trim()))
  const line = (slug: string, copy: number, details: readonly string[], problem: string | null = null): AccountLine => ({
    slug,
    copy,
    name: names.value.account(slug),
    details,
    problem,
    balance: copy === 1 ? (byAccount.get(slug) ?? null) : null,
  })
  return [
    ...book.accounts.map((account) => line(account.slug, 1, detailsOf(account, book.settings.currency))),
    ...[...byAccount.keys()].filter((slug) => !storedSlugs.has(slug)).map((slug) => line(slug, 1, [words.notOnTab])),
    ...unreadAccounts(records).map((unread) =>
      line(unread.slug, unread.copy, unread.iban === '' ? [] : [words.ibanEnding(unread.iban)], unread.problem === null ? words.notRead : bookWords.bookProblem(unread.problem)),
    ),
  ]
})

/** A card's caption on a phone: the short parts, each on one line, why the books do not read it, which wraps, then the newest row's day. */
function captionOf(line: AccountLine): readonly { readonly text: string; readonly wraps: boolean }[] {
  return [
    ...line.details.map((text) => ({ text, wraps: false })),
    ...(line.problem === null ? [] : [{ text: line.problem, wraps: true }]),
    ...(line.balance === null ? [] : [{ text: dayLabel(line.balance.asOf), wraps: false }]),
  ]
}

const open = computed(() => lines.value.filter((line) => line.balance?.closed !== true))
const closed = computed(() => lines.value.filter((line) => line.balance?.closed === true))

const table = roomAtLeast(42)
</script>

<template>
  <section class="flex max-w-measure flex-col gap-6">
    <PageHeader :title="words.title" :description="words.description">
      <template v-if="state.workbook !== null" #actions>
        <UButton :label="words.add" icon="i-lucide-plus" :to="newAccountLink()" data-testid="company-add-account" />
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
        <UButton :label="words.add" icon="i-lucide-plus" :to="newAccountLink()" />
      </template>
    </EmptyState>
    <template v-else-if="state.workbook !== null && balances !== null">
      <CashLeftOutNote :problems="state.workbook.problems" :linked="false" />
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
            <RecordRow v-for="line in group" :key="`${line.slug} ${line.copy}`" :to="accountLink(line.slug, line.copy)" data-testid="company-account-row">
              <th scope="row" class="cell-wraps text-start align-top font-normal">
                <DrillLink kind="record" :to="accountLink(line.slug, line.copy)" in-cell class="inline-flex items-center gap-1" :class="group === closed ? 'text-muted' : 'text-highlighted'">
                  <span>{{ line.name }}</span
                  ><UIcon name="i-lucide-chevron-right" class="size-4 shrink-0 text-muted" aria-hidden="true" />
                </DrillLink>
              </th>
              <td class="cell-wraps align-top text-toned" data-testid="company-account-details">{{ [...line.details, ...(line.problem === null ? [] : [line.problem])].join(' · ') }}</td>
              <td class="text-end align-top text-toned">{{ line.balance === null ? '' : dayLabel(line.balance.asOf) }}</td>
              <td class="text-end align-top">
                <MoneyText v-if="line.balance !== null && group === closed" :cents="line.balance.balance.amount" class="text-muted" data-testid="company-account-balance" />
                <MoneyText v-else-if="line.balance !== null" :cents="line.balance.balance.amount" tone="balance" data-testid="company-account-balance" />
                <span v-else-if="line.problem === null" class="type-caption">{{ words.noRows }}</span>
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
            <li v-for="line in group" :key="`${line.slug} ${line.copy}`" class="border-t border-default first:border-t-0">
              <ListRow :to="accountLink(line.slug, line.copy)" :title="line.name" :quiet="group === closed" data-testid="company-account-row">
                <template #amount>
                  <MoneyText v-if="line.balance !== null && group === closed" :cents="line.balance.balance.amount" class="text-muted" data-testid="company-account-balance" />
                  <MoneyText v-else-if="line.balance !== null" :cents="line.balance.balance.amount" tone="balance" data-testid="company-account-balance" />
                  <span v-else-if="line.problem === null" class="type-caption">{{ words.noRows }}</span>
                </template>
                <template #caption>
                  <span data-testid="company-account-details">
                    <template v-for="(part, place) in captionOf(line)" :key="place">
                      <template v-if="place > 0"> · </template>
                      <span :class="{ 'whitespace-nowrap': !part.wraps }">{{ part.text }}</span>
                    </template>
                  </span>
                </template>
              </ListRow>
            </li>
          </ul>
        </AppCard>
      </template>
    </template>
  </section>
</template>
