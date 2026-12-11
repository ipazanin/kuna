<script setup lang="ts">
import { computed, inject } from 'vue'
import UButton from '@nuxt/ui/components/Button.vue'
import UFormField from '@nuxt/ui/components/FormField.vue'
import USelect from '@nuxt/ui/components/Select.vue'

import { roomAtLeast } from '../../../../shared/layout/pageRoom'
import type { InvestmentBook } from '../../workbook/domain/investmentBook'
import { NEW_RECORD_PAGES } from './heldTransaction'
import type { PickedField } from './heldTransaction'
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
/** The field takes half the form's row, so below 42rem of page New account shows its icon alone and the field keeps room for its placeholder. */
const labelled = roomAtLeast(42)
const items = computed(() => props.book.accounts.map((candidate) => ({ label: candidate.name, value: candidate.id as string })))
</script>

<template>
  <UFormField :label="label" :error="error">
    <div class="flex items-center gap-2">
      <USelect v-model="account" :items="items" :placeholder="words.fields.pickAccount" class="min-w-0 flex-1" :data-testid="testId" />
      <UButton
        v-if="pages !== null"
        :to="pages.account(field)"
        v-bind="labelled ? { label: words.fields.newAccount } : {}"
        :aria-label="words.fields.newAccount"
        icon="i-lucide-plus"
        color="neutral"
        variant="outline"
        class="shrink-0"
        :data-testid="`${testId}-new`"
      />
    </div>
  </UFormField>
</template>
