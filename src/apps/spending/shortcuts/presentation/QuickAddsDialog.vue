<script setup lang="ts">
import { computed, ref } from 'vue'
import UButton from '@nuxt/ui/components/Button.vue'

import { moveShortcut } from '../application/shortcutWrites'
import { shortcutAmount, shortcutsShown, shortcutsWithParts } from '../domain/shortcuts'
import type { ShortcutWithParts } from '../domain/shortcuts'
import ShortcutDialog from './ShortcutDialog.vue'
import { words } from './words'
import AccountMoneyText from '../../accounts/presentation/AccountMoneyText.vue'
import { useSpendingBooks } from '../../workbook/application/spendingStore'
import type { Shortcut } from '../../workbook/domain/shortcut'
import { words as spendingWords } from '../../words'
import { today } from '../../../../shared/calendar/civilDate'
import { EURO } from '../../../../shared/money/currencyCode'
import { useRecordWrites } from '../../../../shared/storage/presentation/useRecordWrites'
import AppDialog from '../../../../shared/ui/AppDialog.vue'
import EmptyState from '../../../../shared/ui/EmptyState.vue'
import ListRow from '../../../../shared/ui/ListRow.vue'
import MoveButtons from '../../../../shared/ui/MoveButtons.vue'
import RecordRow from '../../../../shared/ui/RecordRow.vue'

/** Every quick add in the order its button shows, each opening its own dialog and moving up or down at once, with Add. */
const open = defineModel<boolean>('open', { required: true })

const store = useSpendingBooks()
const writes = useRecordWrites(store)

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

const editorOpen = ref(false)
const editing = ref<ShortcutWithParts | null>(null)

function openEditor(held: ShortcutWithParts | null): void {
  editing.value = held
  editorOpen.value = true
}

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
  <AppDialog v-model:open="open" changes :title="words.list.title" :description="words.list.description">
    <div data-testid="spending-quick-adds-dialog">
      <EmptyState v-if="rows.length === 0" icon="i-lucide-zap" :title="words.list.empty" :description="words.list.emptyDescription" data-testid="spending-shortcuts-empty">
        <template #actions>
          <UButton :label="words.list.add" icon="i-lucide-plus" :disabled="writes.refused.value" data-testid="spending-shortcuts-add" @click="openEditor(null)" />
        </template>
      </EmptyState>
      <div v-else class="flex flex-col gap-3">
        <ol class="flex flex-col border-b border-default" data-testid="spending-shortcuts">
          <RecordRow
            v-for="({ held, name, caption, amount, currency, hidden }, index) in rows"
            :key="held.shortcut.id"
            as="li"
            :open="() => openEditor(held)"
            class="flex items-start gap-2 border-b border-default last:border-b-0"
            data-testid="spending-shortcut"
          >
            <ListRow as="div" flush :title="name" :caption="caption" class="min-w-0 flex-1">
              <template #amount>
                <AccountMoneyText :cents="amount" :currency="currency" tone="flow" />
              </template>
              <template v-if="hidden" #details>
                <span class="break-words type-caption" data-testid="spending-shortcut-hidden">{{ words.list.hidden }}</span>
              </template>
            </ListRow>
            <div class="flex shrink-0 items-center">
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
              <UButton
                icon="i-lucide-pencil"
                color="neutral"
                variant="ghost"
                class="size-11 justify-center"
                :aria-label="words.list.edit(name)"
                data-testid="spending-shortcut-edit"
                @click="openEditor(held)"
              />
            </div>
          </RecordRow>
        </ol>
        <UButton
          :label="words.list.add"
          icon="i-lucide-plus"
          color="neutral"
          variant="outline"
          class="self-start"
          :disabled="writes.refused.value"
          data-testid="spending-shortcuts-add"
          @click="openEditor(null)"
        />
      </div>
    </div>
    <ShortcutDialog v-model:open="editorOpen" :held="editing" />
    <template #end>
      <UButton :label="words.list.done" color="neutral" variant="outline" data-testid="spending-quick-adds-done" @click="open = false" />
    </template>
  </AppDialog>
</template>
