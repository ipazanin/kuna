<script setup lang="ts">
import { computed } from 'vue'
import UButton from '@nuxt/ui/components/Button.vue'

import { moveShortcut } from '../application/shortcutWrites'
import { shortcutAmount, shortcutsShown, shortcutsWithParts } from '../domain/shortcuts'
import { words } from './words'
import AccountMoneyText from '../../accounts/presentation/AccountMoneyText.vue'
import { newQuickAddLink, quickAddLink, SPENDING_TRANSACTIONS_ROUTE } from '../../overview/presentation/spendingLinks'
import { words as screenWords } from '../../screenWords'
import { useSpendingBooks } from '../../workbook/application/spendingStore'
import type { Shortcut } from '../../workbook/domain/shortcut'
import { words as spendingWords } from '../../words'
import { today } from '../../../../shared/calendar/civilDate'
import { EURO } from '../../../../shared/money/currencyCode'
import { useRecordWrites } from '../../../../shared/storage/presentation/useRecordWrites'
import AppCard from '../../../../shared/ui/AppCard.vue'
import DetailsPage from '../../../../shared/ui/DetailsPage.vue'
import EmptyState from '../../../../shared/ui/EmptyState.vue'
import ListRow from '../../../../shared/ui/ListRow.vue'
import MoveButtons from '../../../../shared/ui/MoveButtons.vue'
import { detailsStateOf } from '../../../../shared/ui/detailsPage'

/** Every quick add in the order its button shows, each opening its page and moving up or down at once, with Add. */
const store = useSpendingBooks()
const writes = useRecordWrites(store)

const pageState = computed(() => detailsStateOf(store.state, true))
const back = { to: SPENDING_TRANSACTIONS_ROUTE, label: words.list.back }
const missing = { title: screenWords.quickAdds, line: words.list.empty, icon: 'i-lucide-zap' }

const rows = computed(() => {
  const book = store.state.workbook
  if (book === null) return []
  const shown = new Set(shortcutsShown(book, today()).map(({ shortcut }) => shortcut.id))
  const accounts = new Map(book.accounts.map((account) => [account.id, account]))
  const categories = new Map(book.categories.map((category) => [category.id, category.name]))
  return shortcutsWithParts(book).map((held) => {
    const account = accounts.get(held.shortcut.account)
    return {
      held,
      name: held.shortcut.name === '' ? held.shortcut.payee : held.shortcut.name,
      caption: [account?.name ?? '', held.shortcut.name === '' ? '' : held.shortcut.payee, ...held.parts.map((part) => categories.get(part.category) ?? '')].filter((part) => part !== '').join(' · '),
      amount: shortcutAmount(held.parts),
      currency: account?.currency ?? EURO,
      hidden: !shown.has(held.shortcut.id),
    }
  })
})

/** The move of the quick add whose write runs, which its button shows. */
function movingOf(shortcut: Shortcut): 'up' | 'down' | null {
  return writes.saving(`up-${shortcut.id}`) ? 'up' : writes.saving(`down-${shortcut.id}`) ? 'down' : null
}

async function move(shortcut: Shortcut, step: -1 | 1): Promise<void> {
  const book = store.state.workbook
  if (book !== null)
    await writes.write(words.list.moved, (unit) => moveShortcut(unit, book.shortcuts, shortcut, step), {
      key: `${step === -1 ? 'up' : 'down'}-${shortcut.id}`,
      shownAtOnce: true,
      failedTitle: spendingWords.form.notSaved,
    })
}
</script>

<template>
  <DetailsPage :back="back" :state="pageState" :title="words.list.title" :description="words.list.description" :missing="missing" class="max-w-measure" data-testid="spending-quick-adds-page">
    <template v-if="rows.length > 0" #actions>
      <UButton :to="newQuickAddLink()" :label="words.list.add" icon="i-lucide-plus" :disabled="writes.refused.value" data-testid="spending-shortcuts-add" />
    </template>
    <EmptyState v-if="rows.length === 0" icon="i-lucide-zap" :title="words.list.empty" :description="words.list.emptyDescription" data-testid="spending-shortcuts-empty">
      <template #actions>
        <UButton :to="newQuickAddLink()" :label="words.list.add" icon="i-lucide-plus" :disabled="writes.refused.value" data-testid="spending-shortcuts-add" />
      </template>
    </EmptyState>
    <AppCard v-else :title="words.list.title">
      <ol class="near-figures flex flex-col py-2" data-testid="spending-shortcuts">
        <ListRow
          v-for="({ held, name, caption, amount, currency, hidden }, index) in rows"
          :key="held.shortcut.id"
          :title="name"
          :caption="caption"
          :page="quickAddLink(held.shortcut)"
          class="border-t border-default first:border-t-0"
          data-testid="spending-shortcut"
        >
          <template #amount>
            <AccountMoneyText :cents="amount" :currency="currency" tone="flow" />
          </template>
          <template v-if="hidden" #details>
            <span class="break-words type-caption" data-testid="spending-shortcut-hidden">{{ words.list.hidden }}</span>
          </template>
          <template #trailing>
            <MoveButtons
              :up-label="words.list.up(name)"
              :down-label="words.list.down(name)"
              :first="index === 0"
              :last="index === rows.length - 1"
              :disabled="writes.refused.value"
              :saving="movingOf(held.shortcut)"
              test-id="spending-shortcut"
              @up="move(held.shortcut, -1)"
              @down="move(held.shortcut, 1)"
            />
          </template>
        </ListRow>
      </ol>
    </AppCard>
  </DetailsPage>
</template>
