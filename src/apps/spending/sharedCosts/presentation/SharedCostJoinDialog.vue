<script setup lang="ts">
import { computed } from 'vue'
import UAlert from '@nuxt/ui/components/Alert.vue'
import UButton from '@nuxt/ui/components/Button.vue'

import { sharedCostName } from './sharedCostNames'
import { useSharedCostJoin } from './useSharedCostJoin'
import { words } from './words'
import { sharedCostsNewestFirst } from '../domain/openSharedCosts'
import { useSpendingBooks } from '../../workbook/application/spendingStore'
import type { SharedCost } from '../../workbook/domain/sharedCost'
import type { Transaction } from '../../workbook/domain/transaction'
import { words as spendingWords } from '../../words'
import { dayLabel } from '../../../../shared/calendar/dayLabel'
import { plural } from '../../../../shared/text/translation'
import AppDialog from '../../../../shared/ui/AppDialog.vue'
import ListRow from '../../../../shared/ui/ListRow.vue'
import { TONE_ICONS } from '../../../../shared/ui/toneText'

/** Puts the picked entries in the shared cost whose row is tapped, settled ones too, in one write with Undo. A pick that cannot join says why and every row stays off. */
const open = defineModel<boolean>('open', { required: true })

const props = defineProps<{
  rows: readonly Transaction[]
}>()

const emit = defineEmits<{ done: [] }>()

const store = useSpendingBooks()
const { refusal, join, writes } = useSharedCostJoin(() => props.rows)

const entries = computed(() => plural(words.row.entries(props.rows.length), props.rows.length))

/** Every shared cost newest first, each with its name and its day, and Settled on one that is. */
const choices = computed(() => {
  const book = store.state.workbook
  if (book === null) return []
  return sharedCostsNewestFirst(book.sharedCosts).map((sharedCost) => ({
    sharedCost,
    name: sharedCostName(sharedCost, book.categories),
    caption: [dayLabel(sharedCost.day), sharedCost.settled ? words.row.settled : ''].filter((part) => part !== '').join(' · '),
  }))
})

/** Closes on the tap, so a second tap cannot queue the join again, and the toast tells how the write went. */
async function add(sharedCost: SharedCost): Promise<void> {
  open.value = false
  if (await join(sharedCost)) emit('done')
}
</script>

<template>
  <AppDialog v-model:open="open" changes :title="words.join.title(entries)" :description="words.join.description">
    <div class="flex flex-col gap-4" data-testid="spending-shared-cost-join">
      <UAlert v-if="refusal !== null" color="warning" variant="subtle" :icon="TONE_ICONS.warning" :title="refusal" data-testid="spending-shared-cost-join-refused" />
      <ul class="flex flex-col">
        <li v-for="choice in choices" :key="choice.sharedCost.id" class="border-t border-default first:border-t-0">
          <ListRow
            as="button"
            flush
            :title="choice.name"
            :caption="choice.caption"
            :disabled="refusal !== null || writes.refused.value"
            data-testid="spending-shared-cost-join-choice"
            @click="add(choice.sharedCost)"
          />
        </li>
      </ul>
    </div>
    <template #end>
      <UButton :label="spendingWords.form.cancel" color="neutral" variant="ghost" @click="open = false" />
    </template>
  </AppDialog>
</template>
