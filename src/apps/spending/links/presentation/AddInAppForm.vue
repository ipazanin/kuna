<script setup lang="ts">
import { useTemplateRef } from 'vue'

import type { AddInApp } from './addInApp'
import AddToCompanyForm from './AddToCompanyForm.vue'
import AddToLoansForm from './AddToLoansForm.vue'
import type { Category } from '../../workbook/domain/category'
import type { Transaction } from '../../workbook/domain/transaction'
import type { CurrencyCode } from '../../../../shared/money/currencyCode'

/** The fields that add the record in the app the entry's edit page picked, Loans or Company, and link the entry to it once the page's Save calls `save`. */
defineProps<{
  entry: Transaction
  /** True when the entry has parts, which the link replaces. */
  split: boolean
  currency: CurrencyCode
  adding: AddInApp
  categories: readonly Category[]
}>()

const emit = defineEmits<{ linked: [] }>()
const saving = defineModel<boolean>('saving', { default: false })

const form = useTemplateRef<{ save: () => Promise<void> }>('form')

defineExpose({ save: () => form.value?.save() })
</script>

<template>
  <AddToLoansForm
    v-if="adding.app === 'loans'"
    ref="form"
    v-model:saving="saving"
    :entry="entry"
    :split="split"
    :currency="currency"
    :loans="adding.loans"
    :categories="categories"
    @linked="emit('linked')"
  />
  <AddToCompanyForm
    v-else
    ref="form"
    v-model:saving="saving"
    :entry="entry"
    :split="split"
    :currency="currency"
    :cost-categories="adding.costCategories"
    :categories="categories"
    @linked="emit('linked')"
  />
</template>
