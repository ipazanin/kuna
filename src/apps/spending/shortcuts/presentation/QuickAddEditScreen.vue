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
import SplitPart from '../../../../shared/ui/SplitPart.vue'
import { useHeldRecord } from '../../../../shared/ui/detailsPage'
import { useEditPageForm } from '../../../../shared/ui/useEditPageForm'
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
const named = computed(() => (!editing.value || book.value === null ? null : quickAddNamed(shortcutsWithParts(book.value), route.query['quick-add'])))
const created = ref<readonly Label[]>([])

/** The accounts a quick add can write to: those that take rows by hand today, and the one it names already. */
function accountItemsFor(shown: ShortcutWithParts | null) {
  return (book.value?.accounts ?? [])
    .filter((candidate) => takesNewRowsByHand(candidate, today()) || candidate.id === shown?.shortcut.account)
    .map((candidate) => ({ label: candidate.name, value: candidate.id as string, description: candidate.currency }))
}

const address = [editing, () => route.query['quick-add']]
watch(address, () => (created.value = []))
const { form, leaving, changed, pageState } = useEditPageForm({
  books: store.state,
  address,
  found: () => !editing.value || named.value !== null,
  compared: ({ parts, ...fields }) => ({ ...fields, parts: parts.map(({ key: _key, ...part }) => part) }),
  fill: () => {
    const shown = named.value
    return {
      name: shown?.shortcut.name ?? '',
      account: shown?.shortcut.account ?? accountItemsFor(null)[0]?.value ?? '',
      payee: shown?.shortcut.payee ?? '',
      kind: (shown?.parts[0]?.amount ?? -1) < 0 ? ('out' as const) : ('in' as const),
      parts:
        shown === null ? [blankPart()] : shown.parts.map((part) => partField({ amount: amountForTyping(absAccountMoney(part.amount)), category: part.category, note: part.note, labels: part.labels })),
    }
  },
})
/** The quick add to change, held while a save or delete leaves, so the page shows no not-found state before it leaves. */
const { record: held } = useHeldRecord(
  () => named.value,
  () => leaving.value,
)
const heldName = computed(() => (held.value === null ? '' : held.value.shortcut.name === '' ? held.value.shortcut.payee : held.value.shortcut.name))
const back = computed(() => (held.value === null ? { to: SPENDING_QUICK_ADDS_ROUTE, label: words.page.allQuickAdds } : { to: quickAddLink(held.value.shortcut), label: heldName.value }))
const missing = { title: screenWords.quickAdd, line: words.page.missing, description: words.page.missingHelp, icon: 'i-lucide-zap' }

const account = computed(() => form.value?.account ?? '')
const kind = computed(() => form.value?.kind ?? 'out')
const parts = computed((): readonly PartField[] => form.value?.parts ?? [])
const { tried, markTried } = useTried()

const categories = computed(() => book.value?.categories ?? [])
const labelChoices = computed(() => [...(book.value?.labels ?? []), ...created.value])
/** A part shows Labels only while the book has a label to choose. */
const labelling = computed(() => labelChoices.value.length > 0)
const accountItems = computed(() => accountItemsFor(held.value))
const currency = computed(() => book.value?.accounts.find((candidate) => candidate.id === account.value)?.currency ?? '')
const kindOptions = [
  { value: 'out' as const, label: entryWords.edit.kinds.out },
  { value: 'in' as const, label: entryWords.edit.kinds.in },
]
const categoryItems = computed(() => entryCategoryChoices(categories.value, kind.value, null))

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
  return amountOf(field) === null ? entryWords.edit.anAmount : problem === 'zero' || problem === 'mixed-ways' ? words.edit.refusals[problem] : null
}

function categoryError(field: PartField, index: number): string | null {
  const problem = problems.value[index]
  return !pickable.value.has(field.category) ? entryWords.split.refusals['unknown-category'] : problem === 'unknown-category' || problem === 'between-accounts' ? words.edit.refusals[problem] : null
}

/** The category's error once saving was tried, which its field and its select both show. */
function shownCategoryError(field: PartField, index: number): string | null {
  return tried.value ? categoryError(field, index) : null
}

function labelsError(index: number): string | null {
  return problems.value[index] === 'unknown-label' ? words.edit.refusals['unknown-label'] : null
}

/** The quick add as typed, or null while a field is missing or a part cannot be written as the reader reads it. */
const draft = computed((): ShortcutDraft | null => {
  const onAccount = pickedAccount.value
  if (onAccount === null || readyParts.value.length !== parts.value.length || readyParts.value.length === 0 || problems.value.some((problem) => problem !== null)) return null
  return { name: form.value?.name ?? '', account: onAccount.id, payee: form.value?.payee ?? '', parts: readyParts.value }
})

function addPart(): void {
  if (form.value !== null) form.value.parts = [...form.value.parts, blankPart()]
}

function removePart(key: number): void {
  if (form.value !== null) form.value.parts = form.value.parts.filter((field) => field.key !== key)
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
    shown === null ? words.made : words.edit.saved,
    (unit) => {
      added.forEach((label) => addLabel(unit, label))
      if (shown === null) addShortcut(unit, newShortcut(records, typed))
      else changeShortcut(unit, shown, typed)
    },
    { failedTitle: shown === null ? spendingWords.form.notAdded : spendingWords.form.notSaved },
  )
  if (!written) return
  leaving.value = true
  page.value?.leave(shown === null ? SPENDING_QUICK_ADDS_ROUTE : quickAddLink(shown.shortcut))
}

async function remove(): Promise<void> {
  const shown = held.value
  if (shown === null) return
  leaving.value = true
  if (!(await writes.write(words.edit.deleted, (unit) => deleteShortcut(unit, shown), { key: 'delete', failedTitle: spendingWords.form.notDeleted }))) {
    leaving.value = false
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
    :title="editing ? words.edit.changeTitle : words.edit.addTitle"
    :description="held === null ? words.edit.description : heldName"
    :missing="missing"
    form-id="spending-shortcut"
    :changed="changed"
    :adding="!editing"
    :loading="writes.saving('save')"
    :disabled="writes.busy.value || writes.refused.value"
    test-id="spending-shortcut"
    class="max-w-measure"
    data-testid="spending-shortcut-edit-page"
    @save="save"
  >
    <FormGrid v-if="form !== null">
      <UFormField :label="words.edit.name" :help="words.edit.nameHelp">
        <UInput v-model="form.name" class="w-full" data-testid="spending-shortcut-name" />
      </UFormField>
      <UFormField :label="entryWords.edit.payee">
        <PayeeField v-model="form.payee" data-testid="spending-shortcut-payee" />
      </UFormField>
      <UFormField :label="entryWords.edit.account" :error="(tried && pickedAccount === null && entryWords.edit.pickAccount) || false">
        <USelect v-model="form.account" :items="accountItems" class="w-full" data-testid="spending-shortcut-account" />
      </UFormField>
      <UFormField :label="entryWords.edit.kind">
        <ChoiceButtons v-model="form.kind" :options="kindOptions" :label="entryWords.edit.kind" data-testid="spending-shortcut-kind" />
      </UFormField>
      <div class="flex flex-col gap-4 sm:col-span-2">
        <p v-if="total !== null && pickedAccount !== null" class="flex items-baseline justify-between gap-3 type-body" data-testid="spending-shortcut-total">
          <span class="text-toned">{{ words.edit.total }}</span>
          <AccountMoneyText :cents="total" :currency="pickedAccount.currency" tone="flow" class="font-medium" />
        </p>
        <ol class="flex flex-col gap-5" :aria-label="uiWords.split.parts">
          <SplitPart v-for="(field, index) in form.parts" :key="field.key" :place="index + 1" :category-error="shownCategoryError(field, index)" data-testid="spending-shortcut-part">
            <template v-if="parts.length > 1" #remove>
              <UButton icon="i-lucide-x" color="neutral" variant="ghost" :aria-label="uiWords.split.removePart(index + 1)" data-testid="spending-shortcut-remove-part" @click="removePart(field.key)" />
            </template>
            <template #amount>
              <UFormField :label="parts.length === 1 ? spendingWords.form.amountIn(currency) : uiWords.split.amount" :error="(tried && amountError(field, index)) || false">
                <MoneyInput
                  v-model="field.amount"
                  :placeholder="spendingWords.form.amountPlaceholder"
                  :aria-label="uiWords.split.amountOf(index + 1)"
                  class="w-full"
                  data-testid="spending-shortcut-amount"
                />
              </UFormField>
            </template>
            <template #category>
              <USelectMenu
                v-model="field.category"
                :items="categoryItems"
                value-key="value"
                :placeholder="entryWords.edit.pickCategory"
                :color="shownCategoryError(field, index) === null ? 'neutral' : 'error'"
                :highlight="shownCategoryError(field, index) !== null"
                class="w-full"
                data-testid="spending-shortcut-category"
              />
            </template>
            <template #note>
              <UInput v-model="field.note" :placeholder="uiWords.split.notePlaceholder" class="w-full" data-testid="spending-shortcut-note" />
            </template>
            <template v-if="labelling" #more>
              <UFormField :label="entryWords.edit.labels" :error="(tried && labelsError(index)) || false">
                <LabelsSelect v-model="field.labels" :labels="labelChoices" :name="entryWords.edit.partLabels(uiWords.split.part(index + 1))" class="w-full" @create="withTyped(field, $event)" />
              </UFormField>
            </template>
          </SplitPart>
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
        :label="entryWords.edit.delete"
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
