<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'

import EntryList from './EntryList.vue'
import type { EntryLead } from './entryLine'
import { words } from './words'
import ReceiptPhotoPicker from '../../receipts/presentation/ReceiptPhotoPicker.vue'
import { useReceiptRows } from '../../receipts/presentation/useReceiptRows'
import type { EntriesLine } from '../../sharedCosts/domain/sharedCostEntries'
import { sharedCostHomes } from '../../sharedCosts/presentation/sharedCostNames'
import { useSpendingBooks } from '../../workbook/application/spendingStore'
import { assistKeyKept } from '../../../../shared/ai/presentation/aiProvider'
import type { Label } from '../../../../shared/categorising/domain/labels'
import AppCard from '../../../../shared/ui/AppCard.vue'
import EmptyState from '../../../../shared/ui/EmptyState.vue'
import SearchField from '../../../../shared/ui/SearchField.vue'
import { useAddressSearch } from '../../../../shared/ui/useAddressSearch'

/**
 * A record's entries on its page, newest first, found by a search over their payees, notes, categories and amounts, kept in the
 * address, which a record's page gives only this card. Each entry
 * opens its page or takes a receipt photo, and a shared cost opens its page. The default slot sits under the list.
 */
withDefaults(
  defineProps<{
    /** Newest first. */
    lines: readonly EntriesLine[]
    title: string
    /** The labels each row names, every label of the file unless the page leaves its own out. */
    labels?: readonly Label[] | null
    /** The line the card shows while it holds no entry, or null when the page shows its own empty state in place of the card. */
    empty?: string | null
    lead?: EntryLead
    showAccount?: boolean
  }>(),
  { labels: null, empty: null, lead: 'payee', showAccount: true },
)

const { state } = useSpendingBooks()
const search = useAddressSearch()
const homes = computed(() => sharedCostHomes(state.workbook))

const takesReceipt = useReceiptRows()
const receiptPicker = useTemplateRef('receiptPicker')
</script>

<template>
  <AppCard :title="title" :subtitle="words.newestFirst">
    <template v-if="lines.length > 0" #actions>
      <SearchField v-model="search" :label="words.search.label" :placeholder="words.search.placeholder" :short="words.search.short" data-testid="spending-entries-search" />
    </template>
    <EmptyState v-if="lines.length === 0 && empty !== null" line :title="empty" />
    <EntryList
      v-else
      :lines="lines"
      :search="search"
      :categories="state.workbook?.categories ?? []"
      :labels="labels ?? state.workbook?.labels ?? []"
      :homes="homes"
      :show-account="showAccount"
      heading="h3"
      :lead="lead"
      :takes-receipt="takesReceipt"
      @receipt="receiptPicker?.take($event)"
    />
    <slot />
    <ReceiptPhotoPicker v-if="assistKeyKept" ref="receiptPicker" />
  </AppCard>
</template>
