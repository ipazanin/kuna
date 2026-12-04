<script setup lang="ts">
import { computed, ref } from 'vue'

import { transactionLink } from './transactionsLinks'
import { words } from './words'
import type { ListedRow } from '../domain/listedRows'
import { installedPack } from '../../packs/packContribution'
import AppCard from '../../../../shared/ui/AppCard.vue'
import ListRow from '../../../../shared/ui/ListRow.vue'
import MoneyText from '../../../../shared/ui/MoneyText.vue'
import ShowAllButton, { FIRST_SHOWN } from '../../../../shared/ui/ShowAllButton.vue'

/** A record's rows and costs the owner paid on its page, newest first, the first ten until Show all, each opening its page. */
const props = defineProps<{
  rows: readonly ListedRow[]
  title: string
  subtitle: string
  /** What a row leads with, its counterparty unless the page is the counterparty's own. */
  rowTitle?: (row: ListedRow) => string
  /** The line under a row's title. */
  caption: (row: ListedRow) => string
  /** The test id each row takes. */
  rowTestId: string
}>()

const newestFirst = computed(() =>
  [...props.rows]
    .sort((one, other) => (one.date < other.date ? 1 : one.date > other.date ? -1 : 0))
    .map((listed) => ({
      listed,
      title: props.rowTitle?.(listed) ?? (listed.counterparty || words.noCounterparty),
      caption: props.caption(listed),
      to: listed.kind === 'bank' ? transactionLink(listed) : installedPack().ownerAdvanceLink(listed.advance),
    })),
)
const expanded = ref(false)
const listed = computed(() => (expanded.value ? newestFirst.value : newestFirst.value.slice(0, FIRST_SHOWN)))
</script>

<template>
  <AppCard :title="title" :subtitle="subtitle">
    <ul class="row-list near-figures flex flex-col py-2">
      <li v-for="row in listed" :key="row.listed.key" class="border-t border-default first:border-t-0">
        <ListRow v-bind="row.to === null ? { as: 'div' as const } : { to: row.to }" :title="row.title" :caption="row.caption" :data-testid="rowTestId">
          <template #amount><MoneyText :cents="row.listed.amount" tone="flow" /></template>
        </ListRow>
      </li>
    </ul>
    <ShowAllButton v-if="rows.length > FIRST_SHOWN" v-model:expanded="expanded" :total="rows.length" class="px-4 pb-4 sm:px-5" />
  </AppCard>
</template>
