<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import UButton from '@nuxt/ui/components/Button.vue'

import { dayLabel } from '../../../../shared/calendar/dayLabel'
import MoneyText from '../../../../shared/ui/MoneyText.vue'
import CategoryChip from '../../transactions/presentation/CategoryChip.vue'
import { useWorkbook } from '../../workbook/application/workbookStore'
import type { Transaction } from '../../workbook/domain/workbook'
import { useRecordWrites } from '../../../../shared/storage/presentation/useRecordWrites'
import AppDialog from '../../../../shared/ui/AppDialog.vue'
import { writeOwnerShare } from '../application/ownerShareWrites'
import { ownerShareText, typedOwnerShare } from '../domain/ownerShare'
import type { ShareTarget } from '../domain/ownerShare'
import OwnerShareField from './OwnerShareField.vue'
import { words } from './words'

/** Sets the owner share of one payment, over the default its category gave it, with Undo in the toast. */
const open = defineModel<boolean>('open', { required: true })

const props = defineProps<{
  target: ShareTarget
  /** The payment as Transactions lists it, with its share. */
  row: Pick<Transaction, 'counterparty' | 'date' | 'amount' | 'category' | 'bucket' | 'ownerShare'>
}>()

const { state } = useWorkbook()
const writes = useRecordWrites(useWorkbook())

const typed = ref('')
watch(
  open,
  (opened) => {
    if (opened) typed.value = ownerShareText(props.row.ownerShare) ?? ''
  },
  { immediate: true },
)

const share = computed(() => typedOwnerShare(typed.value))
const changed = computed(() => share.value !== undefined && share.value !== props.row.ownerShare)

async function save(): Promise<void> {
  const records = state.records
  const saved = share.value
  if (records === null || saved === undefined || !changed.value) return
  const written = await writes.write(saved === null ? words.shareDialog.cleared : words.shareDialog.setTo(words.shareInWords(saved)), (unit) => writeOwnerShare(unit, records, props.target, saved), {
    failedTitle: words.shareDialog.notSaved,
    description: props.row.counterparty || words.shareDialog.noCounterpartyRow,
  })
  if (written) open.value = false
}
</script>

<template>
  <AppDialog
    v-model:open="open"
    changes
    width="md"
    :title="words.shareDialog.title"
    :description="words.shareDialog.description(row.counterparty, dayLabel(row.date))"
    :save="{ form: 'owner-share', adding: false, loading: writes.saving('save'), disabled: !changed || writes.busy.value || writes.refused.value, testId: 'owner-share-save' }"
  >
    <form id="owner-share" class="flex flex-col gap-4" data-testid="owner-share" @submit.prevent="save">
      <div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <CategoryChip :category="row.category" :bucket="row.bucket" />
        <MoneyText :cents="row.amount" tone="flow" class="font-medium" />
      </div>
      <OwnerShareField v-model="typed" :category="row.category" :amount="row.amount" show-error />
      <p class="type-caption">{{ words.shareDialog.note }}</p>
    </form>
    <template #end>
      <UButton :label="words.shareDialog.cancel" color="neutral" variant="ghost" @click="open = false" />
    </template>
  </AppDialog>
</template>
