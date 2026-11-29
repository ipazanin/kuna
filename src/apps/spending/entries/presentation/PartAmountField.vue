<script setup lang="ts">
import { computed } from 'vue'
import UFormField from '@nuxt/ui/components/FormField.vue'

import { partAmountErrorId } from './usePartAmounts'
import type { PartAmounts } from './usePartAmounts'
import { words } from './words'
import type { TransactionItem } from '../../workbook/domain/transactionItem'
import MoneyInput from '../../../../shared/ui/MoneyInput.vue'

/** The amount of one part of a split entry, typed in the place of the part's figure while the entry's amount follows its parts. */
const props = defineProps<{
  parts: PartAmounts
  line: TransactionItem
  /** How the part reads, which names the field for a screen reader. */
  title: string
  /** Whether saving was tried, which points the field at the line under the part that says why its amount does not read. */
  tried: boolean
}>()

const errorId = computed(() => (props.tried && props.parts.errorOf(props.line) !== null ? partAmountErrorId(props.line) : undefined))
</script>

<template>
  <UFormField :error="errorId !== undefined" class="w-28 shrink-0">
    <MoneyInput
      :model-value="parts.typed.value[line.id] ?? ''"
      :aria-label="words.dialog.partAmount(title)"
      :aria-describedby="errorId"
      size="sm"
      class="w-full"
      data-testid="spending-entry-part-amount"
      @update:model-value="parts.typeAmount(line, $event)"
    />
  </UFormField>
</template>
