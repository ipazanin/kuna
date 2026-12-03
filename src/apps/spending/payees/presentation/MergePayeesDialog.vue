<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import UButton from '@nuxt/ui/components/Button.vue'
import URadioGroup from '@nuxt/ui/components/RadioGroup.vue'

import { words } from './words'
import { mergePayees } from '../application/payeeWrites'
import { payeeToMerge } from '../domain/payeeMerge'
import type { PayeeTotals } from '../domain/payeeTotals'
import { useSpendingBooks } from '../../workbook/application/spendingStore'
import { words as spendingWords } from '../../words'
import { useRecordWrites } from '../../../../shared/storage/presentation/useRecordWrites'
import { plural } from '../../../../shared/text/translation'
import AppDialog from '../../../../shared/ui/AppDialog.vue'

/** Merges the payees into one under the name picked, with every name and IBAN of theirs, in one write with one Undo. It opens on the payee with the most entries. */
const open = defineModel<boolean>('open', { required: true })
const props = defineProps<{ payees: readonly PayeeTotals[] }>()
const emit = defineEmits<{ merged: [] }>()

const store = useSpendingBooks()
const writes = useRecordWrites(store)

const keptKey = ref('')
watch(open, (opened) => {
  if (opened) keptKey.value = [...props.payees].sort((one, other) => other.rows - one.rows)[0]?.key ?? ''
})

const names = computed(() => props.payees.map((payee) => ({ value: payee.key, label: payee.name, description: plural(words.entries(payee.rows), payee.rows) })))

async function merge(): Promise<void> {
  const book = store.state.workbook
  const records = store.state.records
  if (book === null || records === null) return
  const kept = payeeToMerge(book, keptKey.value)
  const others = props.payees.filter((payee) => payee.key !== keptKey.value).flatMap((payee) => payeeToMerge(book, payee.key) ?? [])
  if (kept === null || others.length === 0) return
  const written = await writes.write(words.merge.merged, (unit) => mergePayees(unit, records, kept, others), { description: kept.names[0] ?? '', failedTitle: spendingWords.form.notSaved })
  if (!written) return
  open.value = false
  emit('merged')
}
</script>

<template>
  <AppDialog v-model:open="open" changes :title="words.merge.title" :description="words.merge.description">
    <form id="spending-merge-payees" data-testid="spending-merge-payees" @submit.prevent="merge">
      <URadioGroup v-model="keptKey" :items="names" :legend="words.merge.name" data-testid="spending-merge-payees-name" />
    </form>
    <template #end>
      <UButton :label="spendingWords.form.cancel" color="neutral" variant="ghost" @click="open = false" />
      <UButton
        type="submit"
        form="spending-merge-payees"
        :label="words.merge.action"
        icon="i-lucide-merge"
        :loading="writes.saving('save')"
        :disabled="writes.busy.value || writes.refused.value"
        data-testid="spending-merge-payees-save"
      />
    </template>
  </AppDialog>
</template>
