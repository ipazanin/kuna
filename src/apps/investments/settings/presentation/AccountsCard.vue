<script setup lang="ts">
import { computed } from 'vue'
import UButton from '@nuxt/ui/components/Button.vue'

import { accountLink, newAccountLink } from '../../accounts/presentation/accountLinks'
import { intakeLine } from '../../accounts/presentation/accountIntake'
import { accountSources } from '../../imports/domain/accountIntake'
import { ibkrMailReader } from '../../mail/domain/ibkrFlexRecipe'
import { useInvestmentsBooks } from '../../workbook/application/investmentsStore'
import type { InvestmentAccount, InvestmentPeriod } from '../../workbook/domain/investmentAccount'
import type { RecordId } from '../../../../shared/storage/domain/recordId'
import { words } from './words'
import AppCard from '../../../../shared/ui/AppCard.vue'
import ListRow from '../../../../shared/ui/ListRow.vue'
import EmptyState from '../../../../shared/ui/EmptyState.vue'

/** The accounts of the Investments file, each with how its rows come in and opening its page, and a way to add one. */
const { state } = useInvestmentsBooks()
const accounts = computed(() => state.workbook?.book.accounts ?? [])
const sources = computed(() => (state.workbook === null ? new Map<RecordId, readonly InvestmentPeriod[]>() : accountSources(state.workbook.book)))
const readerOn = computed(() => ibkrMailReader(state.workbook?.book)?.on === true)

function caption(account: InvestmentAccount): string {
  return [intakeLine(sources.value.get(account.id) ?? [], readerOn.value), account.note].filter((part) => part !== '').join(' · ')
}
</script>

<template>
  <AppCard v-if="state.workbook !== null" id="accounts" :title="words.accounts.title" :subtitle="words.accounts.subtitle" data-testid="investments-accounts">
    <ul v-if="accounts.length > 0" class="flex flex-col divide-y divide-default pt-1">
      <li v-for="account in accounts" :key="account.id" data-testid="investments-account">
        <ListRow :to="accountLink(account)" :title="account.name" data-testid="account-open">
          <template #caption>
            <span data-testid="investments-account-intake">{{ caption(account) }}</span>
          </template>
        </ListRow>
      </li>
    </ul>
    <EmptyState v-else line :title="words.accounts.none" />
    <div class="px-4 pb-4 sm:px-5">
      <UButton :to="newAccountLink()" :label="words.accounts.add" icon="i-lucide-plus" color="neutral" variant="outline" data-testid="account-add" />
    </div>
  </AppCard>
</template>
