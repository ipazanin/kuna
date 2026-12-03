<script setup lang="ts">
import { computed, ref, useTemplateRef, watch } from 'vue'
import { useRoute } from 'vue-router'
import UButton from '@nuxt/ui/components/Button.vue'
import UFormField from '@nuxt/ui/components/FormField.vue'
import USelect from '@nuxt/ui/components/Select.vue'

import { setLimit } from '../application/budgetWrites'
import { budgetIn, nextDue } from '../domain/budgetCarry'
import { words } from './words'
import { spendingFigures } from '../../analytics/domain/spendingFigures'
import { categoryTree } from '../../categories/domain/categoryTree'
import { categoryNamed, limitLink, SPENDING_BUDGETS_ROUTE, SPENDING_LIMIT_EDIT_ROUTE } from '../../overview/presentation/spendingLinks'
import { words as screenWords } from '../../screenWords'
import { useSpendingBooks } from '../../workbook/application/spendingStore'
import { BUDGET_RECORDS } from '../../workbook/domain/spendingKinds'
import { words as spendingWords } from '../../words'
import { today } from '../../../../shared/calendar/civilDate'
import { addMonths, monthOf, monthsFrom, parseMonthKey } from '../../../../shared/calendar/monthKey'
import type { MonthKey } from '../../../../shared/calendar/monthKey'
import { monthLabel } from '../../../../shared/calendar/monthLabel'
import { ZERO, plainAmount } from '../../../../shared/money/money'
import type { Money } from '../../../../shared/money/money'
import { formatMoney } from '../../../../shared/money/moneyFormat'
import { typedAmount } from '../../../../shared/money/typedAmount'
import { useRates } from '../../../../shared/rates/application/pageRates'
import { everydayRates } from '../../../../shared/rates/domain/ratesState'
import { newRecordId, recordIdOf } from '../../../../shared/storage/domain/recordId'
import type { RecordId } from '../../../../shared/storage/domain/recordId'
import { useRecordWrites } from '../../../../shared/storage/presentation/useRecordWrites'
import ChoiceButtons from '../../../../shared/ui/ChoiceButtons.vue'
import EditPage from '../../../../shared/ui/EditPage.vue'
import FormGrid from '../../../../shared/ui/FormGrid.vue'
import MoneyInput from '../../../../shared/ui/MoneyInput.vue'
import { detailsStateOf } from '../../../../shared/ui/detailsPage'
import { useTried } from '../../../../shared/ui/useTried'

/**
 * Sets a monthly limit or a yearly cost on a spending group or category from a month on, or changes or ends the limit of the
 * category `?category=` names. The month starts at `?month=`, or this month. A new limit picks its category, which `?category=`
 * may start it on.
 */
const store = useSpendingBooks()
const writes = useRecordWrites(store)
const rates = useRates()
const route = useRoute()
const page = useTemplateRef('page')
const current = monthOf(today())

/** How far before and after this month a limit can start. */
const MONTHS_AROUND = 12

const editing = computed(() => route.path === SPENDING_LIMIT_EDIT_ROUTE)
const budgets = computed(() => store.state.workbook?.budgets ?? [])
const named = computed(() => (store.state.workbook === null ? null : categoryNamed(store.state.workbook.categories, route.query.category)))
/** The category whose limit the edit page changes, which keeps a budget even once the limit ended. */
const limited = computed(() => (editing.value && named.value !== null && budgets.value.some((budget) => budget.category === named.value?.id) ? named.value : null))
const pageState = computed(() => detailsStateOf(store.state, !editing.value || limited.value !== null))

const monthItems = monthsFrom(addMonths(current, -MONTHS_AROUND), addMonths(current, MONTHS_AROUND)).map((month) => ({ label: monthLabel(month), value: month }))
/** The month the address starts the page in, this month when it names none on offer. */
const startMonth = computed((): MonthKey => {
  const asked = typeof route.query.month === 'string' ? parseMonthKey(route.query.month) : null
  return asked !== null && monthItems.some((item) => item.value === asked) ? asked : current
})

/** The picked category's id, blank until one is picked, since a select item never holds a blank value. */
const picked = ref('')
const amount = ref('')
const from = ref<MonthKey>(current)
const every = ref<'month' | 'year'>('month')
const due = ref<MonthKey>(current)
const { tried, markTried } = useTried()
const yearly = computed(() => every.value === 'year')
const ready = computed(() => store.state.workbook !== null)

const pickedId = computed<RecordId | null>(() => store.state.workbook?.categories.find((category) => category.id === picked.value)?.id ?? null)

interface CategoryItem {
  readonly label: string
  readonly value: string
  readonly class?: string
}

/** Each visible spending group with its visible children under it, and the category the address names even when hidden. */
const categoryItems = computed(() =>
  categoryTree(store.state.workbook?.categories ?? [], ['spending'])
    .filter((entry) => !entry.group.hidden || entry.group.id === named.value?.id || entry.children.some((child) => child.id === named.value?.id))
    .map((entry): CategoryItem[] => [
      { label: entry.group.name, value: entry.group.id },
      ...entry.children.filter((child) => !child.hidden || child.id === named.value?.id).map((child) => ({ label: child.name, value: child.id, class: 'ps-6' })),
    ]),
)

const EVERY_OPTIONS = [
  { value: 'month' as const, label: words.dialog.everyMonth },
  { value: 'year' as const, label: words.dialog.onceAYear },
]

/** The months a yearly cost starting in the picked month can first fall due in: that month and the eleven after it. */
const dueItems = computed(() => monthsFrom(from.value, addMonths(from.value, 11)).map((month) => ({ label: monthLabel(month), value: month })))

/** The budget the picked category has in the picked month, and its amount, zero without one. */
const held = computed(() => (pickedId.value === null ? undefined : budgetIn(budgets.value, pickedId.value, from.value)))
const heldLimit = computed<Money>(() => held.value?.amount ?? ZERO)
const heldYearly = computed(() => held.value?.due !== undefined && held.value.amount > 0)

// The category and the month start as the address names them, once the books are read.
watch(
  [ready, () => route.query.category, startMonth],
  ([read]) => {
    if (!read) return
    picked.value = named.value?.id ?? ''
    from.value = startMonth.value
  },
  { immediate: true },
)

// How often follows the picked category's budget when the page opens or the category changes, and a later change of month keeps what the person chose.
watch(
  [ready, pickedId],
  ([read]) => {
    if (read) every.value = heldYearly.value ? 'year' : 'month'
  },
  { immediate: true },
)

// The amount shown is always the picked category's limit in the picked month, so Save never writes one category's figure onto another.
watch(
  [ready, heldLimit],
  ([read, limit]) => {
    if (read) amount.value = limit > 0 ? plainAmount(limit) : ''
  },
  { immediate: true },
)

// A yearly cost keeps its due month as the picked month moves, falling due in the same month of the year.
watch(
  [ready, held, from],
  ([read, budget, month]) => {
    if (read) due.value = nextDue(budget?.due !== undefined && budget.amount > 0 ? budget.due : due.value, month)
  },
  { immediate: true },
)

const typed = computed(() => {
  const cents = typedAmount(amount.value)
  return cents !== null && cents > 0 ? cents : null
})

/** Whether a field differs from what the picked category holds in the picked month, or the category or month from where the page started. */
const changed = computed(
  () =>
    picked.value !== (named.value?.id ?? '') ||
    from.value !== startMonth.value ||
    amount.value !== (heldLimit.value > 0 ? plainAmount(heldLimit.value) : '') ||
    yearly.value !== heldYearly.value ||
    (yearly.value && heldYearly.value && due.value !== nextDue(held.value?.due ?? due.value, from.value)),
)

const DRAFT = recordIdOf(BUDGET_RECORDS, newRecordId())

/** What the yearly cost as typed sets aside in its first month, with what an earlier run of it carries in. */
const setAside = computed(() => {
  const book = store.state.workbook
  const category = pickedId.value
  if (!yearly.value || book === null || category === null || typed.value === null) return null
  const kept = book.budgets.filter((budget) => !(budget.category === category && budget.from === from.value))
  const draft = { id: held.value?.id ?? DRAFT, category, from: from.value, amount: typed.value, due: due.value }
  return (
    spendingFigures({ ...book, budgets: [...kept, draft] }, everydayRates(rates.value))
      .limitsIn(from.value)
      .find((month) => month.category === category)?.limit ?? null
  )
})

const errors = computed(() => ({
  category: pickedId.value === null ? words.dialog.aCategory : null,
  amount: typed.value === null ? words.dialog.anAmount : null,
}))

const back = computed(() => (limited.value === null ? { to: SPENDING_BUDGETS_ROUTE, label: words.page.allLimits } : { to: limitLink(limited.value), label: limited.value.name }))
const missing = { title: screenWords.limit, line: words.page.missing, description: words.page.missingHelp, icon: 'i-lucide-gauge' }

async function write(title: string, limit: Money, key: string, dueIn: MonthKey | null): Promise<void> {
  const records = store.state.records
  const category = pickedId.value
  const month = from.value
  if (records === null || category === null) return
  if (await writes.write(title, (unit) => setLimit(unit, records, category, month, limit, dueIn), { key, failedTitle: spendingWords.form.notSaved })) {
    page.value?.leave(limitLink({ id: category }))
  }
}

async function save(): Promise<void> {
  markTried()
  if (errors.value.category !== null || typed.value === null) return
  await write(words.dialog.set, typed.value, 'save', yearly.value ? due.value : null)
}

async function end(): Promise<void> {
  await write(words.dialog.ended, ZERO, 'end', null)
}
</script>

<template>
  <EditPage
    ref="page"
    :back="back"
    :state="pageState"
    :title="heldLimit > 0 ? words.dialog.changeTitle : words.dialog.title"
    :description="limited?.name ?? ''"
    :missing="missing"
    form-id="spending-limit"
    :changed="changed"
    :save-label="words.dialog.save"
    :loading="writes.saving('save')"
    :disabled="writes.busy.value || writes.refused.value"
    test-id="spending-limit"
    class="max-w-measure"
    data-testid="spending-limit-edit-page"
    @save="save"
  >
    <FormGrid>
      <UFormField v-if="!editing" :label="words.dialog.category" :error="(tried && errors.category) || false" class="sm:col-span-2">
        <USelect v-model="picked" :items="categoryItems" :placeholder="words.dialog.aCategory" class="w-full" data-testid="spending-limit-category" />
      </UFormField>
      <UFormField :label="words.dialog.every" :help="yearly ? words.dialog.yearlyDescription : words.dialog.description" class="sm:col-span-2">
        <ChoiceButtons v-model="every" :options="EVERY_OPTIONS" :label="words.dialog.every" data-testid="spending-limit-every" />
      </UFormField>
      <UFormField :label="yearly ? words.dialog.yearlyAmount : words.dialog.amount" :error="(tried && errors.amount) || false">
        <MoneyInput v-model="amount" :placeholder="spendingWords.form.amountPlaceholder" class="w-full" data-testid="spending-limit-amount" />
      </UFormField>
      <UFormField :label="words.dialog.from" :help="words.dialog.fromHelp">
        <USelect v-model="from" :items="monthItems" class="w-full" data-testid="spending-limit-from" />
      </UFormField>
      <UFormField v-if="yearly" :label="words.dialog.due" :help="setAside === null ? '' : words.dialog.dueHelp(formatMoney(setAside), monthLabel(from))" class="sm:col-span-2">
        <USelect v-model="due" :items="dueItems" class="w-full" data-testid="spending-limit-due" />
      </UFormField>
    </FormGrid>
    <template #start>
      <UButton
        v-if="heldLimit > 0"
        :label="words.dialog.end"
        icon="i-lucide-circle-stop"
        color="error"
        variant="ghost"
        :loading="writes.saving('end')"
        :disabled="writes.busy.value || writes.refused.value"
        data-testid="spending-limit-end"
        @click="end"
      />
    </template>
  </EditPage>
</template>
