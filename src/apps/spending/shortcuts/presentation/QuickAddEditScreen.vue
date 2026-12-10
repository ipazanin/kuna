<script setup lang="ts">
import { computed, ref, useTemplateRef, watch } from 'vue'
import { useRoute } from 'vue-router'
import UButton from '@nuxt/ui/components/Button.vue'
import UFormField from '@nuxt/ui/components/FormField.vue'
import UInput from '@nuxt/ui/components/Input.vue'
import USelect from '@nuxt/ui/components/Select.vue'
import USelectMenu from '@nuxt/ui/components/SelectMenu.vue'

import { addShortcut, changeShortcut, deleteShortcut, newShortcut } from '../application/shortcutWrites'
import { shortcutAmount, shortcutPartProblem, shortcutsWithParts } from '../domain/shortcuts'
import type { ShortcutDraft, ShortcutPartProblem, ShortcutWithParts } from '../domain/shortcuts'
import { words } from './words'
import AccountMoneyText from '../../accounts/presentation/AccountMoneyText.vue'
import { entryCategoryChoices } from '../../entries/presentation/categoryChoices'
import { words as entryWords } from '../../entries/presentation/words'
import { addLabel } from '../../labels/application/labelWrites'
import { newLabel } from '../../labels/domain/labels'
import { quickAddLink, quickAddNamed, SPENDING_QUICK_ADD_EDIT_ROUTE, SPENDING_QUICK_ADDS_ROUTE } from '../../overview/presentation/spendingLinks'
import PayeeField from '../../payees/presentation/PayeeField.vue'
import { words as screenWords } from '../../screenWords'
import { useSpendingBooks } from '../../workbook/application/spendingStore'
import { takesNewRowsByHand } from '../../workbook/domain/account'
import { words as spendingWords } from '../../words'
import { today } from '../../../../shared/calendar/civilDate'
import { labelCalled, labelNameProblem } from '../../../../shared/categorising/domain/labels'
import type { Label } from '../../../../shared/categorising/domain/labels'
import { absAccountMoney, negateAccountMoney, typedAccountAmount } from '../../../../shared/money/accountMoney'
import type { AccountMoney } from '../../../../shared/money/accountMoney'
import { amountForTyping } from '../../../../shared/money/typedAmount'
import type { RecordId } from '../../../../shared/storage/domain/recordId'
import { useRecordWrites } from '../../../../shared/storage/presentation/useRecordWrites'
import ChoiceButtons from '../../../../shared/ui/ChoiceButtons.vue'
import EditPage from '../../../../shared/ui/EditPage.vue'
import FormGrid from '../../../../shared/ui/FormGrid.vue'
import LabelsSelect from '../../../../shared/ui/LabelsSelect.vue'
import MoneyInput from '../../../../shared/ui/MoneyInput.vue'
import { detailsStateOf } from '../../../../shared/ui/detailsPage'
import { useTried } from '../../../../shared/ui/useTried'
import { words as uiWords } from '../../../../shared/ui/words'

/**
 * Makes a quick add, or changes or deletes the one `?quick-add=` names: its button's name, its account and payee, which way the
 * money goes, and its parts. Delete leaves for the list of quick adds, with Undo in its toast. Entries it wrote stay.
 */
const store = useSpendingBooks()
const writes = useRecordWrites(store)
const route = useRoute()
const page = useTemplateRef('page')

/** One part as typed: its amount above zero, category, note and labels, with a key of its own for the list. */
interface PartField {
  readonly key: number
  amount: string
  category: string
  note: string
  labels: readonly RecordId[]
}

let keys = 0
const partField = (fields: Omit<PartField, 'key'>): PartField => ({ ...fields, key: (keys += 1) })
const blankPart = (): PartField => partField({ amount: '', category: '', note: '', labels: [] })

const book = computed(() => store.state.workbook)
const editing = computed(() => route.path === SPENDING_QUICK_ADD_EDIT_ROUTE)
/** The quick add to change, held while its delete runs so the page shows no not-found state before it leaves. */
const kept = ref<ShortcutWithParts | null>(null)
const deleting = ref(false)
const held = computed(() => {
  if (!editing.value || book.value === null) return null
  return quickAddNamed(shortcutsWithParts(book.value), route.query['quick-add']) ?? (deleting.value ? kept.value : null)
})
const pageState = computed(() => detailsStateOf(store.state, !editing.value || held.value !== null))
const heldName = computed(() => (held.value === null ? '' : held.value.shortcut.name === '' ? held.value.shortcut.payee : held.value.shortcut.name))
const back = computed(() => (held.value === null ? { to: SPENDING_QUICK_ADDS_ROUTE, label: words.page.allQuickAdds } : { to: quickAddLink(held.value.shortcut), label: heldName.value }))
const missing = { title: screenWords.quickAdd, line: words.page.missing, description: words.page.missingHelp, icon: 'i-lucide-zap' }

const name = ref('')
const account = ref('')
const payee = ref('')
const kind = ref<'out' | 'in'>('out')
const parts = ref<PartField[]>([blankPart()])
const created = ref<readonly Label[]>([])
const { tried, markTried } = useTried()

const categories = computed(() => book.value?.categories ?? [])
const labelChoices = computed(() => [...(book.value?.labels ?? []), ...created.value])
/** A part shows Labels only while the book has a label to choose, and its Note takes the row Labels would share. */
const labelling = computed(() => labelChoices.value.length > 0)
const accountItems = computed(() =>
  (book.value?.accounts ?? [])
    .filter((candidate) => takesNewRowsByHand(candidate, today()) || candidate.id === held.value?.shortcut.account)
    .map((candidate) => ({ label: candidate.name, value: candidate.id as string, description: candidate.currency })),
)
const currency = computed(() => book.value?.accounts.find((candidate) => candidate.id === account.value)?.currency ?? '')
const kindOptions = [
  { value: 'out' as const, label: entryWords.dialog.kinds.out },
  { value: 'in' as const, label: entryWords.dialog.kinds.in },
]
const categoryItems = computed(() => entryCategoryChoices(categories.value, kind.value, null))

/** The fields as the page starts them, which `changed` compares with. */
const start = ref('')
const fieldsNow = (): string => JSON.stringify([name.value, account.value, payee.value, kind.value, parts.value.map((field) => [field.amount, field.category, field.note, field.labels])])

/** Fills the fields once the books are read, and again for another quick add, never over what the person typed. */
watch(
  [() => book.value !== null, () => held.value?.shortcut.id],
  ([read]) => {
    if (!read || deleting.value) return
    const shown = held.value
    name.value = shown?.shortcut.name ?? ''
    account.value = shown?.shortcut.account ?? accountItems.value[0]?.value ?? ''
    payee.value = shown?.shortcut.payee ?? ''
    kind.value = (shown?.parts[0]?.amount ?? -1) < 0 ? 'out' : 'in'
    parts.value =
      shown === null ? [blankPart()] : shown.parts.map((part) => partField({ amount: amountForTyping(absAccountMoney(part.amount)), category: part.category, note: part.note, labels: part.labels }))
    created.value = []
    start.value = fieldsNow()
  },
  { immediate: true },
)

const changed = computed(() => fieldsNow() !== start.value)

/** The labels with the one a typed name names: a label already there, or a new one Save adds. A blank name adds none. */
function withTyped(field: PartField, typed: string): void {
  const named = labelCalled(typed, labelChoices.value)
  const label = named ?? (labelNameProblem(typed, labelChoices.value, null) === null ? newLabel(typed) : null)
  if (label === null || field.labels.includes(label.id)) return
  if (named === null) created.value = [...created.value, label]
  field.labels = [...field.labels, label.id]
}

const pickedAccount = computed(() => book.value?.accounts.find((candidate) => candidate.id === account.value) ?? null)
const pickable = computed(() => new Set(categoryItems.value.flat().flatMap((choice) => (choice.value === undefined ? [] : [choice.value]))))

function amountOf(field: PartField): AccountMoney | null {
  const typed = typedAccountAmount(field.amount)
  return typed === null || typed <= 0 ? null : kind.value === 'out' ? negateAccountMoney(typed) : typed
}

/** Each part as it would be written, or null while its amount or category is missing. */
const typedParts = computed(() =>
  parts.value.map((field) => {
    const amount = amountOf(field)
    const category = categories.value.find((candidate) => candidate.id === field.category)
    return amount === null || category === undefined ? null : { amount, category: category.id, note: field.note.trim(), labels: field.labels }
  }),
)
const readyParts = computed(() => typedParts.value.flatMap((part) => (part === null ? [] : [part])))
/** What a tap writes, once every part has an amount. */
const total = computed(() => {
  const amounts = parts.value.flatMap((field) => {
    const amount = amountOf(field)
    return amount === null ? [] : [{ amount }]
  })
  return amounts.length === parts.value.length ? shortcutAmount(amounts) : null
})
/** Why each part cannot be written as the reader reads it, by its place. */
const problems = computed((): readonly (ShortcutPartProblem | null)[] =>
  typedParts.value.map((part) => (part === null ? null : shortcutPartProblem(part, readyParts.value, { categories: categories.value, labels: labelChoices.value }))),
)

function amountError(field: PartField, index: number): string | null {
  const problem = problems.value[index]
  return amountOf(field) === null ? entryWords.dialog.anAmount : problem === 'zero' || problem === 'mixed-ways' ? words.dialog.refusals[problem] : null
}

function categoryError(field: PartField, index: number): string | null {
  const problem = problems.value[index]
  return !pickable.value.has(field.category) ? entryWords.split.refusals['unknown-category'] : problem === 'unknown-category' || problem === 'between-accounts' ? words.dialog.refusals[problem] : null
}

function labelsError(index: number): string | null {
  return problems.value[index] === 'unknown-label' ? words.dialog.refusals['unknown-label'] : null
}

/** The quick add as typed, or null while a field is missing or a part cannot be written as the reader reads it. */
const draft = computed((): ShortcutDraft | null => {
  const onAccount = pickedAccount.value
  if (onAccount === null || readyParts.value.length !== parts.value.length || readyParts.value.length === 0 || problems.value.some((problem) => problem !== null)) return null
  return { name: name.value, account: onAccount.id, payee: payee.value, parts: readyParts.value }
})

function addPart(): void {
  parts.value = [...parts.value, blankPart()]
}

function removePart(key: number): void {
  parts.value = parts.value.filter((field) => field.key !== key)
}

async function save(): Promise<void> {
  markTried()
  const typed = draft.value
  const shown = held.value
  const records = store.state.records
  if (typed === null || records === null) return
  const carried = new Set(typed.parts.flatMap((part) => part.labels))
  const added = created.value.filter((label) => carried.has(label.id))
  const written = await writes.write(
    shown === null ? words.made : words.dialog.saved,
    (unit) => {
      added.forEach((label) => addLabel(unit, label))
      if (shown === null) addShortcut(unit, newShortcut(records, typed))
      else changeShortcut(unit, shown, typed)
    },
    { failedTitle: shown === null ? spendingWords.form.notAdded : spendingWords.form.notSaved },
  )
  if (written) page.value?.leave(shown === null ? SPENDING_QUICK_ADDS_ROUTE : quickAddLink(shown.shortcut))
}

async function remove(): Promise<void> {
  const shown = held.value
  if (shown === null) return
  kept.value = shown
  deleting.value = true
  if (!(await writes.write(words.dialog.deleted, (unit) => deleteShortcut(unit, shown), { key: 'delete', failedTitle: spendingWords.form.notDeleted }))) {
    deleting.value = false
    return
  }
  page.value?.leaveTo(SPENDING_QUICK_ADDS_ROUTE)
}
</script>

<template>
  <EditPage
    ref="page"
    :back="back"
    :state="pageState"
    :title="editing ? words.dialog.changeTitle : words.dialog.addTitle"
    :description="held === null ? words.dialog.description : heldName"
    :missing="missing"
    form-id="spending-shortcut"
    :changed="changed && !deleting"
    :adding="!editing"
    :loading="writes.saving('save')"
    :disabled="writes.busy.value || writes.refused.value"
    test-id="spending-shortcut"
    class="max-w-measure"
    data-testid="spending-shortcut-edit-page"
    @save="save"
  >
    <FormGrid>
      <UFormField :label="words.dialog.name" :help="words.dialog.nameHelp">
        <UInput v-model="name" class="w-full" data-testid="spending-shortcut-name" />
      </UFormField>
      <UFormField :label="entryWords.dialog.payee">
        <PayeeField v-model="payee" data-testid="spending-shortcut-payee" />
      </UFormField>
      <UFormField :label="entryWords.dialog.account" :error="(tried && pickedAccount === null && entryWords.dialog.pickAccount) || false">
        <USelect v-model="account" :items="accountItems" class="w-full" data-testid="spending-shortcut-account" />
      </UFormField>
      <UFormField :label="entryWords.dialog.kind">
        <ChoiceButtons v-model="kind" :options="kindOptions" :label="entryWords.dialog.kind" data-testid="spending-shortcut-kind" />
      </UFormField>
      <div class="flex flex-col gap-3 sm:col-span-2">
        <p v-if="total !== null && pickedAccount !== null" class="type-caption" data-testid="spending-shortcut-total">
          {{ words.dialog.total }} <AccountMoneyText :cents="total" :currency="pickedAccount.currency" tone="flow" />
        </p>
        <ol class="flex flex-col gap-3" :aria-label="uiWords.split.parts">
          <li
            v-for="(field, index) in parts"
            :key="field.key"
            class="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-x-3 gap-y-2 border-b border-default pb-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]"
            data-testid="spending-shortcut-part"
          >
            <UFormField
              :label="parts.length === 1 ? spendingWords.form.amountIn(currency) : uiWords.split.part(index + 1)"
              :error="(tried && amountError(field, index)) || false"
              :class="{ 'col-span-2 sm:col-span-1': parts.length === 1 }"
            >
              <MoneyInput
                v-model="field.amount"
                :placeholder="spendingWords.form.amountPlaceholder"
                :aria-label="uiWords.split.amountOf(index + 1)"
                class="w-full"
                data-testid="spending-shortcut-amount"
              />
            </UFormField>
            <UButton
              v-if="parts.length > 1"
              icon="i-lucide-x"
              color="neutral"
              variant="ghost"
              class="sm:col-start-3 sm:row-start-1"
              :aria-label="uiWords.split.removePart(index + 1)"
              data-testid="spending-shortcut-remove-part"
              @click="removePart(field.key)"
            />
            <UFormField
              :label="entryWords.dialog.category"
              :error="(tried && categoryError(field, index)) || false"
              class="col-span-2 sm:col-start-2 sm:row-start-1"
              :class="parts.length === 1 ? 'sm:col-span-2' : 'sm:col-span-1'"
            >
              <USelectMenu v-model="field.category" :items="categoryItems" value-key="value" :placeholder="entryWords.dialog.pickCategory" class="w-full" data-testid="spending-shortcut-category" />
            </UFormField>
            <UFormField :label="spendingWords.form.note" class="col-span-2" :class="{ 'sm:col-span-1': labelling }">
              <UInput v-model="field.note" class="w-full" data-testid="spending-shortcut-note" />
            </UFormField>
            <UFormField v-if="labelling" :label="entryWords.dialog.labels" :error="(tried && labelsError(index)) || false" class="col-span-2">
              <LabelsSelect v-model="field.labels" :labels="labelChoices" :name="entryWords.dialog.partLabels(uiWords.split.part(index + 1))" class="w-full" @create="withTyped(field, $event)" />
            </UFormField>
          </li>
        </ol>
      </div>
      <UButton
        :label="uiWords.split.addPart"
        icon="i-lucide-plus"
        color="neutral"
        variant="outline"
        class="justify-self-start sm:col-span-2"
        data-testid="spending-shortcut-add-part"
        @click="addPart"
      />
    </FormGrid>
    <template #start>
      <UButton
        v-if="editing"
        :label="entryWords.dialog.delete"
        icon="i-lucide-trash-2"
        color="error"
        variant="ghost"
        :loading="writes.saving('delete')"
        :disabled="writes.busy.value || writes.refused.value"
        data-testid="spending-shortcut-delete"
        @click="remove"
      />
    </template>
  </EditPage>
</template>
