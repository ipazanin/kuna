<script setup lang="ts">
import { computed, ref, useTemplateRef, watch } from 'vue'
import { useRoute } from 'vue-router'
import UAlert from '@nuxt/ui/components/Alert.vue'
import UButton from '@nuxt/ui/components/Button.vue'
import UFormField from '@nuxt/ui/components/FormField.vue'
import UInput from '@nuxt/ui/components/Input.vue'
import USelectMenu from '@nuxt/ui/components/SelectMenu.vue'
import USwitch from '@nuxt/ui/components/Switch.vue'

import { sharedCostHomes, sharedCostName } from './sharedCostNames'
import { words } from './words'
import { eurosOfNewSharedCost } from '../domain/sharedCostEntries'
import { addSharedCost, changeSharedCost, deleteSharedCost, joinSharedCost, leaveSharedCost, newSharedCost } from '../application/sharedCostWrites'
import type { SharedCostDraft } from '../application/sharedCostWrites'
import AccountMoneyText from '../../accounts/presentation/AccountMoneyText.vue'
import { sharedCostCounts } from '../../analytics/domain/countedRow'
import { entryCategoryChoices } from '../../entries/presentation/categoryChoices'
import LabelsAndEventFields from '../../entries/presentation/LabelsAndEventFields.vue'
import { useLabelsAndEvents } from '../../entries/presentation/useLabelsAndEvents'
import { entriesNamed, sharedCostLink, sharedCostNamed, SPENDING_SHARED_COST_EDIT_ROUTE, SPENDING_TRANSACTIONS_ROUTE, transactionsLink } from '../../overview/presentation/spendingLinks'
import CountsUnderField from '../../payees/presentation/CountsUnderField.vue'
import { words as payeeWords } from '../../payees/presentation/words'
import { words as screenWords } from '../../screenWords'
import { useSpendingBooks } from '../../workbook/application/spendingStore'
import { BY_DAYS } from '../../workbook/domain/event'
import type { EventChoice } from '../../workbook/domain/event'
import { rowItemsOf } from '../../workbook/domain/rowItems'
import type { SharedCost } from '../../workbook/domain/sharedCost'
import type { Transaction } from '../../workbook/domain/transaction'
import { words as spendingWords } from '../../words'
import { mainCategoryOf } from '../../../../shared/categorising/domain/mainCategory'
import { civilDate, parseCivilDate } from '../../../../shared/calendar/civilDate'
import { dayLabel } from '../../../../shared/calendar/dayLabel'
import { monthOf } from '../../../../shared/calendar/monthKey'
import { sumAccountMoney } from '../../../../shared/money/accountMoney'
import { EURO } from '../../../../shared/money/currencyCode'
import { formatMoney } from '../../../../shared/money/moneyFormat'
import { useRates } from '../../../../shared/rates/application/pageRates'
import { everydayRates } from '../../../../shared/rates/domain/ratesState'
import type { UnitOfWork } from '../../../../shared/storage/application/repository'
import type { RecordId } from '../../../../shared/storage/domain/recordId'
import { useRecordWrites } from '../../../../shared/storage/presentation/useRecordWrites'
import { language } from '../../../../shared/text/language'
import { plural } from '../../../../shared/text/translation'
import DayField from '../../../../shared/ui/DayField.vue'
import EditPage from '../../../../shared/ui/EditPage.vue'
import FormGrid from '../../../../shared/ui/FormGrid.vue'
import NoteLine from '../../../../shared/ui/NoteLine.vue'
import { detailsStateOf } from '../../../../shared/ui/detailsPage'
import { TONE_ICONS } from '../../../../shared/ui/toneText'
import { useTried } from '../../../../shared/ui/useTried'

/**
 * Makes a shared cost of the entries `?entries=` names, or changes the one `?cost=` names: its day, who it counts under, its
 * category, labels, event, note and Settled, its entries and what it counts. Who it counts under names it, so that field is always
 * open, people first. A new one lists its entries, each marked when it moves out of another shared cost. One to change gives each
 * entry a button that takes it out at once, and Delete, which sends its entries back to To review and leaves for Entries of its
 * month. Every field the chat can set is here.
 */
const store = useSpendingBooks()
const writes = useRecordWrites(store)
const rates = useRates()
const route = useRoute()
const page = useTemplateRef('page')

const book = computed(() => store.state.workbook)
const categories = computed(() => book.value?.categories ?? [])
const itemsOf = computed(() => rowItemsOf({ items: book.value?.items ?? [] }))
const editing = computed(() => route.path === SPENDING_SHARED_COST_EDIT_ROUTE)

/** The shared cost to change, held while its delete runs so the page shows no not-found state before it leaves. */
const held = ref<SharedCost | null>(null)
const deleting = ref(false)
const sharedCost = computed(() => {
  if (!editing.value || book.value === null) return null
  return sharedCostNamed(book.value.sharedCosts, route.query.cost) ?? (deleting.value ? held.value : null)
})
/** The entries a new shared cost holds, or null when the address names one the books do not hold. */
const rows = computed((): readonly Transaction[] | null => (editing.value || book.value === null ? null : entriesNamed(book.value.transactions, route.query.entries)))
const pageState = computed(() => detailsStateOf(store.state, editing.value ? sharedCost.value !== null : rows.value !== null))

const back = computed(() =>
  sharedCost.value === null ? { to: SPENDING_TRANSACTIONS_ROUTE, label: words.page.allEntries } : { to: sharedCostLink(sharedCost.value), label: sharedCostName(sharedCost.value, categories.value) },
)
const missing = computed(() =>
  editing.value
    ? { title: screenWords.sharedCost, line: words.page.missing, description: words.page.missingHelp, icon: 'i-lucide-users' }
    : { title: screenWords.newSharedCost, line: words.page.missingEntries, description: words.page.missingEntriesHelp, icon: 'i-lucide-users' },
)

const date = ref('')
const payee = ref('')
const category = ref('')
const note = ref('')
const settled = ref(false)
const labels = ref<readonly RecordId[]>([])
const event = ref<EventChoice>(BY_DAYS)
const { tried, markTried } = useTried()
const day = computed(() => parseCivilDate(date.value))
const kit = useLabelsAndEvents(() => day.value)

/** What the shared cost counts in euros, or would count once made, null while the rates do not reach one of its days. */
const euros = computed(() => {
  const current = book.value
  if (current === null) return null
  const shown = sharedCost.value
  if (shown === null) return eurosOfNewSharedCost(current, rows.value ?? [], everydayRates(rates.value))
  return sharedCostCounts(current, everydayRates(rates.value)).get(shown.id)?.parts[0]?.euros ?? null
})

/** Its entries, each with the parts of it the shared cost holds, and for a new one every part and the other shared costs they leave. */
const members = computed(() => {
  const shown = sharedCost.value
  const current = book.value
  if (current === null) return []
  const homes = sharedCostHomes(current)
  return (shown === null ? (rows.value ?? []) : current.transactions).flatMap((row) => {
    const parts = itemsOf.value(row).filter((item) => shown === null || item.sharedCost === shown.id)
    const account = current.accounts.find((candidate) => candidate.id === row.account)
    if (parts.length === 0) return []
    const leaves = shown === null ? [...new Set(parts.flatMap((part) => (part.sharedCost === null ? [] : [homes.get(part.sharedCost) ?? words.dialog.title])))].join(', ') : ''
    return [{ row, parts, leaves, currency: account?.currency ?? EURO, line: [dayLabel(row.date), row.payee, account?.name ?? ''].filter((part) => part !== '').join(' · ') }]
  })
})

/** Money out takes a spending category, and money that came back on the whole an income one or a spending one it lowers. */
const side = computed((): 'out' | 'in' => {
  if (sharedCost.value !== null) return (euros.value ?? 0) > 0 ? 'in' : 'out'
  return sumAccountMoney((rows.value ?? []).map((row) => row.amount)) > 0 ? 'in' : 'out'
})
const categoryItems = computed(() => entryCategoryChoices(categories.value, side.value, sharedCost.value?.category ?? null, { withFixed: false }))
const pickable = computed(() => new Set(categoryItems.value.flat().flatMap((choice) => (choice.value === undefined ? [] : [choice.value]))))
const categoryName = computed(() => categories.value.find((candidate) => candidate.id === category.value)?.name ?? '')

/** The fields as the page starts them, which `changed` compares with. */
const start = ref({ date: '', payee: '', category: '', note: '', settled: false, labels: [] as readonly RecordId[], event: BY_DAYS as EventChoice })

/** Fills the fields once the books are read, and again for another shared cost or other entries, never over what the person typed. */
watch(
  () => [book.value !== null, sharedCost.value?.id, route.query.entries] as const,
  ([read]) => {
    if (!read || deleting.value) return
    const shown = sharedCost.value
    const picked = rows.value ?? []
    const out = picked.filter((row) => row.amount < 0)
    const first = [...(out.length > 0 ? out : picked)].sort((left, right) => (left.date < right.date ? -1 : 1))[0]
    const usual = mainCategoryOf(out.flatMap((row) => itemsOf.value(row)))
    start.value = {
      date: shown?.day ?? first?.date ?? '',
      payee: shown?.payee ?? '',
      category: shown?.category ?? (usual !== null && pickable.value.has(usual) ? usual : ''),
      note: shown?.note ?? '',
      settled: shown?.settled ?? false,
      labels: shown?.labels ?? [],
      event: shown?.event ?? BY_DAYS,
    }
    date.value = start.value.date
    payee.value = start.value.payee
    category.value = start.value.category
    note.value = start.value.note
    settled.value = start.value.settled
    labels.value = start.value.labels
    event.value = start.value.event
    kit.start([])
  },
  { immediate: true },
)

const changed = computed(
  () =>
    date.value !== start.value.date ||
    payee.value !== start.value.payee ||
    category.value !== start.value.category ||
    note.value !== start.value.note ||
    settled.value !== start.value.settled ||
    event.value !== start.value.event ||
    labels.value.join() !== start.value.labels.join(),
)

const errors = computed(() => ({
  date: day.value === null ? spendingWords.form.aDate(civilDate(2026, 3, 15)) : null,
  category: pickable.value.has(category.value) ? null : words.dialog.pickCategory,
}))

/** Why the picked entries cannot make a shared cost: one is linked to a record in another app, or is a move between your accounts. */
const refusal = computed(() => {
  if (sharedCost.value !== null) return null
  const picked = rows.value ?? []
  if (picked.some((row) => row.pair !== null)) return words.dialog.transfer
  return picked.some((row) => itemsOf.value(row).some((item) => item.link !== null)) ? words.dialog.linked : null
})

async function save(): Promise<void> {
  markTried()
  const records = store.state.records
  const on = day.value
  const shown = sharedCost.value
  const picked = rows.value ?? []
  const filed = categories.value.find((candidate) => candidate.id === category.value)
  if (records === null || on === null || filed === undefined || Object.values(errors.value).some((error) => error !== null) || refusal.value !== null) return
  const draft: SharedCostDraft = { day: on, payee: payee.value, category: filed.id, labels: labels.value, event: event.value, note: note.value, settled: settled.value }
  const work = (unit: UnitOfWork): void => {
    kit.addCarried(unit, new Set(labels.value))
    if (shown !== null) {
      changeSharedCost(unit, records, shown, draft)
      return
    }
    const made = newSharedCost(draft)
    addSharedCost(unit, records, made)
    joinSharedCost(unit, records, categories.value, picked, made, language)
  }
  if (await writes.write(shown === null ? words.dialog.made : words.dialog.saved, work, { failedTitle: spendingWords.form.notSaved })) {
    page.value?.leave(shown === null ? SPENDING_TRANSACTIONS_ROUTE : sharedCostLink(shown))
  }
}

async function takeOut(row: Transaction, parts: readonly { readonly id: RecordId }[]): Promise<void> {
  const records = store.state.records
  const current = book.value
  if (records === null || current === null) return
  await writes.write(words.dialog.takenOut, (unit) => leaveSharedCost(unit, records, current.sharedCosts, [row], new Set(parts.map((part) => part.id))), {
    key: `take-out-${row.id}`,
    description: row.payee,
    failedTitle: spendingWords.form.notSaved,
  })
}

async function remove(): Promise<void> {
  const records = store.state.records
  const shown = sharedCost.value
  if (records === null || shown === null) return
  const count = members.value.length
  held.value = shown
  deleting.value = true
  const done = await writes.write(plural(words.dialog.deleted(count), count), (unit) => deleteSharedCost(unit, records, shown), { key: 'delete', failedTitle: spendingWords.form.notDeleted })
  if (!done) {
    deleting.value = false
    return
  }
  page.value?.leaveTo(transactionsLink(monthOf(shown.day)))
}
</script>

<template>
  <EditPage
    ref="page"
    :back="back"
    :state="pageState"
    :title="editing ? screenWords.editSharedCost : words.dialog.makeTitle"
    :description="sharedCost === null ? words.dialog.description : sharedCostName(sharedCost, categories)"
    :missing="missing"
    form-id="spending-shared-cost"
    :changed="changed && !deleting"
    :save-label="editing ? words.dialog.save : words.dialog.make"
    :save-icon="editing ? 'i-lucide-save' : 'i-lucide-users'"
    :loading="writes.saving('save')"
    :disabled="writes.busy.value || writes.refused.value"
    test-id="spending-shared-cost"
    class="max-w-measure"
    data-testid="spending-shared-cost-edit-page"
    @save="save"
  >
    <FormGrid>
      <UFormField :label="words.dialog.day" :error="(tried && errors.date) || false">
        <DayField v-model="date" class="w-full" data-testid="spending-shared-cost-day" />
      </UFormField>
      <UFormField :label="words.dialog.category" :error="(tried && errors.category) || false">
        <USelectMenu v-model="category" :items="categoryItems" value-key="value" :placeholder="words.dialog.pickCategory" class="w-full" data-testid="spending-shared-cost-category" />
      </UFormField>
      <div class="sm:col-span-2">
        <CountsUnderField v-model="payee" open entry-payee="" :name="payeeWords.countsUnder.label" />
      </div>
      <UFormField :label="words.dialog.note" class="sm:col-span-2">
        <UInput v-model="note" class="w-full" data-testid="spending-shared-cost-note" />
      </UFormField>
      <LabelsAndEventFields
        v-if="kit.labelling.value"
        v-model:labels="labels"
        v-model:event="event"
        :kit="kit"
        :part="null"
        :filed-under="category"
        testid="spending-shared-cost"
        class="sm:col-span-2"
      />
      <UFormField v-if="editing" :help="words.dialog.settledHelp" class="sm:col-span-2">
        <USwitch v-model="settled" :label="words.dialog.settled" data-testid="spending-shared-cost-settled" />
      </UFormField>
      <div class="flex flex-col gap-2 sm:col-span-2" data-testid="spending-shared-cost-members">
        <p class="type-label">{{ words.dialog.entries }}</p>
        <p class="type-caption" data-testid="spending-shared-cost-counts">
          {{ euros === null ? words.dialog.notRated : categoryName === '' ? words.dialog.countsAmount(formatMoney(euros, 'always')) : words.dialog.counts(formatMoney(euros, 'always'), categoryName) }}
        </p>
        <ul class="flex flex-col divide-y divide-default">
          <li v-for="member in members" :key="member.row.id" class="flex items-center gap-3 py-1.5">
            <span class="flex min-w-0 flex-1 flex-col gap-0.5">
              <span class="break-words type-caption">{{ member.line }}</span>
              <NoteLine v-if="member.leaves !== ''" as="span" tone="warning" icon="i-lucide-arrow-right-left" data-testid="spending-shared-cost-moves">{{
                words.dialog.movesFrom(member.leaves)
              }}</NoteLine>
            </span>
            <AccountMoneyText :cents="sumAccountMoney(member.parts.map((part) => part.amount))" :currency="member.currency" tone="flow" class="shrink-0 type-caption" />
            <UButton
              v-if="editing"
              icon="i-lucide-x"
              color="neutral"
              variant="ghost"
              size="sm"
              :aria-label="words.dialog.takeOut(member.line)"
              :loading="writes.saving(`take-out-${member.row.id}`)"
              :disabled="writes.refused.value"
              data-testid="spending-shared-cost-take-out"
              @click="takeOut(member.row, member.parts)"
            />
          </li>
        </ul>
      </div>
      <UAlert v-if="refusal !== null" color="warning" variant="subtle" :icon="TONE_ICONS.warning" :title="refusal" class="sm:col-span-2" data-testid="spending-shared-cost-refused" />
    </FormGrid>
    <template #start>
      <UButton
        v-if="editing"
        :label="words.dialog.delete"
        icon="i-lucide-trash-2"
        color="error"
        variant="ghost"
        :loading="writes.saving('delete')"
        :disabled="writes.busy.value || writes.refused.value"
        data-testid="spending-shared-cost-delete"
        @click="remove"
      />
    </template>
  </EditPage>
</template>
