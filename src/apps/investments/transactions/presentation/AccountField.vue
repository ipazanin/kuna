<script setup lang="ts">
import { computed, inject } from 'vue'
import UFormField from '@nuxt/ui/components/FormField.vue'
import USelect from '@nuxt/ui/components/Select.vue'

import NewRecordButton from '../../../../shared/ui/NewRecordButton.vue'
import type { InvestmentBook } from '../../workbook/domain/investmentBook'
import { NEW_RECORD_PAGES } from './newRecordPages'
import type { PickedField } from './newRecordPages'
import { words } from './words'

/** One of the file's accounts by its id, or a new one added on its own page and picked on the way back. */
const account = defineModel<string>({ required: true })

const props = defineProps<{
  label: string
  error: string | false
  book: InvestmentBook
  /** The transaction's field a new account goes into. */
  field: Extract<PickedField, 'account' | 'toAccount'>
  testId: string
}>()

const pages = inject(NEW_RECORD_PAGES, null)
const items = computed(() => props.book.accounts.map((candidate) => ({ label: candidate.name, value: candidate.id as string })))
</script>

<template>
  <UFormField :label="label" :error="error">
    <div class="flex items-center gap-2">
      <USelect v-model="account" :items="items" :placeholder="words.fields.pickAccount" class="min-w-0 flex-1" :data-testid="testId" />
      <NewRecordButton v-if="pages !== null" :to="pages.account(field)" :label="words.fields.newAccount" :data-testid="`${testId}-new`" />
    </div>
  </UFormField>
</template>
