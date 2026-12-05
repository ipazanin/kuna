<script setup lang="ts">
import { computed, ref } from 'vue'
import UButton from '@nuxt/ui/components/Button.vue'
import USelect from '@nuxt/ui/components/Select.vue'
import USelectMenu from '@nuxt/ui/components/SelectMenu.vue'

import { TRANSACTION_KINDS, listedTransactions, passesFilter } from '../domain/listedTransactions'
import type { TransactionKind } from '../domain/listedTransactions'
import { usePortfolio } from '../../holdings/presentation/usePortfolio'
import { useInvestmentsBooks } from '../../workbook/application/investmentsStore'
import { hasTransactions } from '../../workbook/domain/investmentBook'
import { transactionLine } from './transactionLine'
import { newTransactionLink } from './transactionPages'
import TransactionRows from './TransactionRows.vue'
import { words } from './words'
import { foundBy, searchQuery } from '../../../../shared/text/searchQuery'
import { plural } from '../../../../shared/text/translation'
import AppCard from '../../../../shared/ui/AppCard.vue'
import EmptyState from '../../../../shared/ui/EmptyState.vue'
import PageHeader from '../../../../shared/ui/PageHeader.vue'
import ScreenSkeleton from '../../../../shared/ui/ScreenSkeleton.vue'
import SearchField from '../../../../shared/ui/SearchField.vue'
import { useAddressSearch } from '../../../../shared/ui/useAddressSearch'

/** Every record of the Investments file, newest first by month, found by kind, account, holding, words and amount, each opening its page. */
const { state } = useInvestmentsBooks()
const { sources } = usePortfolio()

/** Every filter's "all" choice, since a select cannot hold null. */
const ALL = 'all'

const kind = ref<TransactionKind | typeof ALL>(ALL)
const account = ref<string>(ALL)
const instrument = ref<string>(ALL)
const search = useAddressSearch()

const kindItems = [{ value: ALL, label: words.filters.allKinds }, ...TRANSACTION_KINDS.map((value) => ({ value, label: words.filters.kinds[value] }))]
const accountItems = computed(() => [
  { value: ALL, label: words.filters.allAccounts },
  ...(state.workbook?.book.accounts ?? []).map((candidate) => ({ value: candidate.id as string, label: candidate.name })),
])
const instrumentItems = computed(() => [
  { value: ALL, label: words.filters.allHoldings },
  ...(state.workbook?.book.instruments ?? []).map((candidate) => ({ value: candidate.id as string, label: candidate.name, description: candidate.symbol })),
])

const noTransactions = computed(() => state.workbook !== null && !hasTransactions(state.workbook.book) && state.workbook.book.prices.length === 0)
const loading = computed(() => (state.workbook === null && state.status !== 'error') || (state.workbook !== null && !noTransactions.value && sources.value === null))

const listed = computed(() => (sources.value === null ? [] : listedTransactions(sources.value.book, sources.value.rates)))

/** The records the filters keep and the search finds by what happened, the holding, the account, the terms, the note or the euros. */
const records = computed(() => {
  const book = state.workbook?.book
  const filter = {
    kind: kind.value === ALL ? null : kind.value,
    account: book?.accounts.find((candidate) => candidate.id === account.value)?.id ?? null,
    instrument: book?.instruments.find((candidate) => candidate.id === instrument.value)?.id ?? null,
  }
  const query = searchQuery(search.value)
  return listed.value
    .filter((entry) => passesFilter(entry, filter))
    .map((entry) => ({ entry, line: transactionLine(entry) }))
    .filter(({ entry, line }) => foundBy(query, [line.kind, line.subject, line.account, line.terms, line.moved, line.foreign, entry.record.note], line.euros === null ? [] : [line.euros]))
})
</script>

<template>
  <section class="flex max-w-measure flex-col gap-6">
    <PageHeader :title="words.title" v-bind="listed.length === 0 ? {} : { description: plural(words.description(listed.length), listed.length) }">
      <template v-if="state.workbook !== null && !noTransactions" #actions>
        <UButton :to="newTransactionLink()" :label="words.add" icon="i-lucide-plus" data-testid="transactions-add" />
      </template>
    </PageHeader>
    <ScreenSkeleton v-if="loading" :heading="false" :cards="1" data-testid="transactions-loading" />
    <EmptyState v-else-if="noTransactions" icon="i-lucide-arrow-left-right" :title="words.title" :description="words.emptyDescription" data-testid="transactions-empty">
      <template #actions>
        <UButton :to="newTransactionLink()" :label="words.add" icon="i-lucide-plus" data-testid="transactions-add" />
      </template>
    </EmptyState>
    <AppCard v-else-if="state.workbook !== null" data-testid="transactions">
      <template #header>
        <div class="flex flex-wrap items-center gap-2">
          <USelect v-model="kind" :items="kindItems" size="sm" :aria-label="words.filters.kind" class="w-full sm:w-52" data-testid="transactions-kind" />
          <USelect v-model="account" :items="accountItems" size="sm" :aria-label="words.filters.account" class="w-full sm:w-44" data-testid="transactions-account" />
          <USelectMenu
            v-model="instrument"
            :items="instrumentItems"
            value-key="value"
            :filter-fields="['label', 'description']"
            size="sm"
            :aria-label="words.filters.holding"
            class="w-full sm:w-52"
            data-testid="transactions-instrument"
          />
          <SearchField v-model="search" :label="words.filters.search" :placeholder="words.filters.searchPlaceholder" :short="words.filters.search" data-testid="transactions-search" />
        </div>
      </template>
      <EmptyState v-if="records.length === 0" line :title="words.noMatch" data-testid="transactions-none" />
      <TransactionRows v-else :records="records" :label="words.title" show-account month-heading="h2" />
    </AppCard>
  </section>
</template>
