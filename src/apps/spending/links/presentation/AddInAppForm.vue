<script setup lang="ts">
import { useTemplateRef } from 'vue'

import type { AddInApp } from './addInApp'
import type { LinkStep } from '../application/linkWithRecord'
import type { LinkTarget } from '../domain/linkTarget'
import AddToCompanyForm from './AddToCompanyForm.vue'
import AddToLoansForm from './AddToLoansForm.vue'
import type { Category } from '../../workbook/domain/category'
import type { Transaction } from '../../workbook/domain/transaction'
import type { CurrencyCode } from '../../../../shared/money/currencyCode'

/** The fields that add the record in the app the entry's page picked, Loans or Company, and link the entry to it once the page's Save calls `save`. */
defineProps<{
  entry: Transaction
  /** True when the entry has parts, which the link replaces. */
  split: boolean
  currency: CurrencyCode
  adding: AddInApp
  categories: readonly Category[]
  /** How the entry is linked to the record added, in the write Undo takes back with it. Left out, `linkEntry`. */
  link?: LinkStep<LinkTarget> | undefined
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
    :link="link"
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
    :link="link"
    @linked="emit('linked')"
  />
</template>
