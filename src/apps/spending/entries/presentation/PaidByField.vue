<script setup lang="ts">
import { computed } from 'vue'
import type { RouteLocationRaw } from 'vue-router'
import UButton from '@nuxt/ui/components/Button.vue'
import UFormField from '@nuxt/ui/components/FormField.vue'
import USelect from '@nuxt/ui/components/Select.vue'

import { words } from './words'
import type { PaidBy } from '../application/paidForYouWrites'
import { paidForYouKind } from '../../links/domain/linkTarget'
import { rowLinkText } from '../../workbook/domain/rowLink'
import { roomAtLeast } from '../../../../shared/layout/pageRoom'

/**
 * Who paid an entry for you: the informal loan in Loans with that person, and under it what the entry does to that loan, repaid
 * in kind when they owe you and borrowed in kind when you owe them, which follows the loan and is never picked. New beside it
 * opens Loans' page that adds an informal loan for someone who has none yet.
 */
const props = defineProps<{
  loans: readonly PaidBy[]
  /** Whether Loans has its file open, so its loans can be listed. */
  loansOpen: boolean
  /** Loans' page that adds an informal loan, or null without one. */
  newLoan: RouteLocationRaw | null
  error: string | false
  paidBy: PaidBy | null
}>()

/** The picked loan's link as text, blank for none. */
const loanKey = defineModel<string>({ required: true })

/** The field takes half the form's row, so below 42rem of page New shows its icon alone and the select keeps room for its placeholder. */
const labelled = roomAtLeast(42)
/** Each loan by the person on it, with the loan's name too when that person has more than one, so a picked loan reads apart from the others. */
const items = computed(() =>
  props.loans.map((loan) => {
    const shared = props.loans.filter((other) => other.counterparty === loan.counterparty).length > 1
    return { label: shared ? `${loan.counterparty} (${loan.name})` : loan.counterparty, value: rowLinkText(loan.link), description: loan.name }
  }),
)
const kindLine = computed(() => (props.paidBy === null ? '' : words.paidForYou.kinds[paidForYouKind(props.paidBy.direction)](props.paidBy.counterparty)))
const emptyLine = computed(() => (props.loansOpen ? words.paidForYou.noLoans : words.paidForYou.loansClosed))
/** The empty line already says why nothing can be picked, so the field does not say it again. */
const shownError = computed(() => (props.error === emptyLine.value && items.value.length === 0 ? false : props.error))
</script>

<template>
  <UFormField :label="words.paidForYou.paidBy" :help="kindLine" :error="shownError" data-testid="spending-entry-paid-by-field">
    <div v-if="items.length > 0" class="flex items-center gap-2">
      <USelect v-model="loanKey" :items="items" :placeholder="words.paidForYou.pickLoan" class="min-w-0 flex-1" data-testid="spending-entry-paid-by" />
      <UButton
        v-if="newLoan !== null"
        :to="newLoan"
        v-bind="labelled ? { label: words.paidForYou.newLoan } : {}"
        :aria-label="words.paidForYou.addLoan"
        icon="i-lucide-plus"
        color="neutral"
        variant="outline"
        class="shrink-0"
        data-testid="spending-entry-paid-by-add-loan"
      />
    </div>
    <div v-else class="flex flex-col items-start gap-2">
      <p class="type-aside" data-testid="spending-entry-paid-by-empty">{{ emptyLine }}</p>
      <UButton v-if="newLoan !== null" :to="newLoan" :label="words.paidForYou.addLoan" icon="i-lucide-plus" color="neutral" variant="outline" data-testid="spending-entry-paid-by-add-loan" />
    </div>
  </UFormField>
</template>
