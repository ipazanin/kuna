<script setup lang="ts">
import { computed, ref, useTemplateRef } from 'vue'

import EntryList from './EntryList.vue'
import type { EntryLead } from './entryLine'
import { words } from './words'
import ReceiptPhotoPicker from '../../receipts/presentation/ReceiptPhotoPicker.vue'
import { useReceiptRows } from '../../receipts/presentation/useReceiptRows'
import type { EntriesLine } from '../../sharedCosts/domain/sharedCostEntries'
import SharedCostDialog from '../../sharedCosts/presentation/SharedCostDialog.vue'
import { sharedCostHomes } from '../../sharedCosts/presentation/sharedCostNames'
import { useSpendingBooks } from '../../workbook/application/spendingStore'
import type { SharedCost } from '../../workbook/domain/sharedCost'
import { assistKeyKept } from '../../../../shared/ai/presentation/aiProvider'
import type { Label } from '../../../../shared/categorising/domain/labels'
import AppCard from '../../../../shared/ui/AppCard.vue'
import EmptyState from '../../../../shared/ui/EmptyState.vue'
import ShowAllButton, { FIRST_SHOWN } from '../../../../shared/ui/ShowAllButton.vue'

/**
 * A record's entries on its page, newest first, the first ten until Show all. Each entry opens its page or takes a receipt photo,
 * and a shared cost opens its dialog. The default slot sits under the list.
 */
const props = withDefaults(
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
const expanded = ref(false)
const listed = computed(() => (expanded.value ? props.lines : props.lines.slice(0, FIRST_SHOWN)))
const homes = computed(() => sharedCostHomes(state.workbook))

const sharedCostOpen = ref(false)
const openedSharedCost = ref<SharedCost | null>(null)
const takesReceipt = useReceiptRows()
const receiptPicker = useTemplateRef('receiptPicker')

function openSharedCost(picked: SharedCost): void {
  openedSharedCost.value = picked
  sharedCostOpen.value = true
}
</script>

<template>
  <AppCard :title="title" :subtitle="words.newestFirst">
    <EmptyState v-if="lines.length === 0 && empty !== null" line :title="empty" />
    <template v-else>
      <EntryList
        :lines="listed"
        :categories="state.workbook?.categories ?? []"
        :labels="labels ?? state.workbook?.labels ?? []"
        :homes="homes"
        :show-account="showAccount"
        heading="h3"
        :lead="lead"
        :takes-receipt="takesReceipt"
        @open-shared-cost="openSharedCost"
        @receipt="receiptPicker?.take($event)"
      />
      <ShowAllButton v-if="lines.length > FIRST_SHOWN" v-model:expanded="expanded" :total="lines.length" class="px-4 pb-4 sm:px-5" />
    </template>
    <slot />
    <SharedCostDialog v-if="state.workbook !== null" v-model:open="sharedCostOpen" :shared-cost="openedSharedCost" :rows="[]" />
    <ReceiptPhotoPicker v-if="assistKeyKept" ref="receiptPicker" />
  </AppCard>
</template>
