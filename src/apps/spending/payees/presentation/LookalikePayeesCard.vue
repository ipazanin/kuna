<script setup lang="ts">
import { computed, ref } from 'vue'
import UButton from '@nuxt/ui/components/Button.vue'

import { words } from './words'
import { markPayeesNotSame } from '../application/payeeWrites'
import type { PayeeTotals } from '../domain/payeeTotals'
import { useSpendingBooks } from '../../workbook/application/spendingStore'
import { words as spendingWords } from '../../words'
import { useRecordWrites } from '../../../../shared/storage/presentation/useRecordWrites'
import { plural } from '../../../../shared/text/translation'
import AppCard from '../../../../shared/ui/AppCard.vue'
import ShowAllButton, { FIRST_SHOWN } from '../../../../shared/ui/ShowAllButton.vue'

/** Groups of payees that look like one firm, each with Merge, which opens the merge dialog on them, and Not the same, which stops suggesting them together. */
const props = defineProps<{ groups: readonly (readonly PayeeTotals[])[] }>()
const emit = defineEmits<{ merge: [payees: readonly PayeeTotals[]] }>()

const store = useSpendingBooks()
const writes = useRecordWrites(store)

const allShown = ref(false)
const lines = computed(() =>
  (allShown.value ? props.groups : props.groups.slice(0, FIRST_SHOWN)).map((payees) => {
    const rows = payees.reduce((sum, payee) => sum + payee.rows, 0)
    return { key: payees.map((payee) => payee.key).join('\n'), payees, names: payees.map((payee) => payee.name).join(' · '), caption: plural(words.entries(rows), rows) }
  }),
)

async function notSame(key: string, payees: readonly PayeeTotals[]): Promise<void> {
  const book = store.state.workbook
  if (book === null) return
  await writes.write(
    words.lookalikes.notSameDone,
    (unit) =>
      markPayeesNotSame(
        unit,
        book,
        payees.map((payee) => payee.key),
      ),
    { key: `not-same-${key}`, failedTitle: spendingWords.form.notSaved },
  )
}
</script>

<template>
  <AppCard :title="words.lookalikes.title" :subtitle="words.lookalikes.subtitle" data-testid="spending-payees-lookalikes">
    <ul class="flex flex-col divide-y divide-default">
      <li v-for="line in lines" :key="line.key" class="flex flex-col gap-2 px-4 py-3 sm:px-5" data-testid="spending-payees-lookalike">
        <div>
          <p class="type-row-title break-words">{{ line.names }}</p>
          <p class="type-caption">{{ line.caption }}</p>
        </div>
        <div class="flex flex-wrap gap-2">
          <UButton :label="words.lookalikes.merge" icon="i-lucide-merge" :disabled="writes.refused.value" data-testid="spending-payees-lookalike-merge" @click="emit('merge', line.payees)" />
          <UButton
            :label="words.lookalikes.notSame"
            color="neutral"
            variant="ghost"
            :loading="writes.saving(`not-same-${line.key}`)"
            :disabled="writes.refused.value"
            data-testid="spending-payees-lookalike-not-same"
            @click="notSame(line.key, line.payees)"
          />
        </div>
      </li>
    </ul>
    <ShowAllButton v-if="groups.length > FIRST_SHOWN" v-model:expanded="allShown" :total="groups.length" class="px-4 pb-4 sm:px-5" />
  </AppCard>
</template>
