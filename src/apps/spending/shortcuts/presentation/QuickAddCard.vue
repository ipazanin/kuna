<script setup lang="ts">
import { computed, ref } from 'vue'
import UButton from '@nuxt/ui/components/Button.vue'

import { addEntryFromShortcut } from '../application/shortcutWrites'
import { shortcutAmount, shortcutsShown } from '../domain/shortcuts'
import type { ShortcutWithParts } from '../domain/shortcuts'
import QuickAddsDialog from './QuickAddsDialog.vue'
import ShortcutDialog from './ShortcutDialog.vue'
import { words } from './words'
import AccountMoneyText from '../../accounts/presentation/AccountMoneyText.vue'
import { useSpendingBooks } from '../../workbook/application/spendingStore'
import { takesNewRowsByHand } from '../../workbook/domain/account'
import { words as spendingWords } from '../../words'
import { today } from '../../../../shared/calendar/civilDate'
import { EURO } from '../../../../shared/money/currencyCode'
import { formatAccountMoney } from '../../../../shared/money/moneyFormat'
import { usePhoneLayout } from '../../../../shared/layout/viewport'
import { useRecordWrites } from '../../../../shared/storage/presentation/useRecordWrites'
import AppCard from '../../../../shared/ui/AppCard.vue'
import EmptyState from '../../../../shared/ui/EmptyState.vue'
import MenuButton from '../../../../shared/ui/MenuButton.vue'

/**
 * A button per quick add, on Overview and at the top of Entries, four on a phone and six on a wider screen with the rest in a menu,
 * each adding its entry for today in one tap. Change opens the list of quick adds, and while there is none Add opens a new one.
 * Nothing shows while no quick add is on file and no account takes typed rows.
 */
const store = useSpendingBooks()
const writes = useRecordWrites(store)
const phone = usePhoneLayout()

const shown = computed(() => {
  const book = store.state.workbook
  if (book === null) return []
  const currencyOf = new Map(book.accounts.map((account) => [account.id, account.currency]))
  return shortcutsShown(book, today()).map((held) => {
    const currency = currencyOf.get(held.shortcut.account) ?? EURO
    const amount = shortcutAmount(held.parts)
    const name = held.shortcut.name === '' ? held.shortcut.payee : held.shortcut.name
    return { held, name, amount, currency, money: formatAccountMoney(amount, currency, 'always') }
  })
})
const offered = computed(() => {
  const book = store.state.workbook
  return book !== null && (book.shortcuts.length > 0 || book.accounts.some((account) => takesNewRowsByHand(account, today())))
})
const none = computed(() => store.state.workbook?.shortcuts.length === 0)
const managing = ref(false)
const adding = ref(false)
/** One row of buttons on a wide card, at least three columns so two buttons keep their width. */
const WIDE_COLUMNS = ['@4xl:grid-cols-3', '@4xl:grid-cols-4', '@4xl:grid-cols-5', '@4xl:grid-cols-6'] as const
const room = computed(() => (phone.value ? 4 : 6))
/** The buttons that fit, and the rest behind More, so the menu always holds at least two. */
const buttons = computed(() => (shown.value.length <= room.value ? shown.value : shown.value.slice(0, room.value - 1)))
const rest = computed(() => shown.value.slice(buttons.value.length))
const wideColumns = computed(() => WIDE_COLUMNS[Math.min(6, Math.max(3, buttons.value.length + (rest.value.length > 0 ? 1 : 0))) - 3])

async function add(held: ShortcutWithParts, name: string): Promise<void> {
  const records = store.state.records
  if (records === null) return
  await writes.write(words.added(name), (unit) => addEntryFromShortcut(unit, records, held, today()), { key: `shortcut-${held.shortcut.id}`, failedTitle: spendingWords.form.notAdded })
}

function addFromMenu(id: string): void {
  const picked = rest.value.find(({ held }) => held.shortcut.id === id)
  if (picked !== undefined) void add(picked.held, picked.name)
}
</script>

<template>
  <AppCard v-if="offered" :title="words.title" data-testid="spending-quick-add">
    <template #actions>
      <UButton v-if="none" :label="words.list.add" icon="i-lucide-plus" color="neutral" variant="ghost" size="sm" data-testid="spending-quick-add-new" @click="adding = true" />
      <UButton v-else :label="words.change" icon="i-lucide-pencil" color="neutral" variant="ghost" size="sm" data-testid="spending-quick-add-change" @click="managing = true" />
    </template>
    <EmptyState v-if="shown.length === 0" line :title="none ? words.none : words.noneShown" data-testid="spending-quick-add-none" />
    <div v-else class="@container px-4 pt-3 pb-4 sm:px-5">
      <div class="grid grid-cols-2 gap-2 @md:grid-cols-3" :class="wideColumns">
        <UButton
          v-for="{ held, name, amount, currency, money } in buttons"
          :key="held.shortcut.id"
          color="neutral"
          variant="outline"
          class="min-w-0 flex-col items-start gap-0.5 text-start"
          :aria-label="words.addThis(name, money)"
          :loading="writes.saving(`shortcut-${held.shortcut.id}`)"
          :disabled="writes.refused.value"
          data-testid="spending-quick-add-button"
          @click="add(held, name)"
        >
          <span class="w-full break-words">{{ name }}</span>
          <AccountMoneyText :cents="amount" :currency="currency" tone="flow" />
        </UButton>
        <MenuButton
          v-if="rest.length > 0"
          :label="words.more(rest.length)"
          icon="i-lucide-ellipsis"
          :choices="rest.map(({ held, name, money }) => ({ value: held.shortcut.id, label: name, description: money }))"
          class="justify-center"
          data-testid="spending-quick-add-more"
          @pick="addFromMenu"
        />
      </div>
    </div>
    <QuickAddsDialog v-model:open="managing" />
    <ShortcutDialog v-model:open="adding" :held="null" />
  </AppCard>
</template>
