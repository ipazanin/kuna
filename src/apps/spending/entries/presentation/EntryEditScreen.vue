<script setup lang="ts">
import { computed, ref, useTemplateRef, watch } from 'vue'
import { useRoute } from 'vue-router'
import UButton from '@nuxt/ui/components/Button.vue'
import UFormField from '@nuxt/ui/components/FormField.vue'
import UInput from '@nuxt/ui/components/Input.vue'
import USelect from '@nuxt/ui/components/Select.vue'

import { entryCategoryChoices } from './categoryChoices'
import EntryLinesField from './EntryLinesField.vue'
import EntryPersonFlag from './EntryPersonFlag.vue'
import EntrySplitFields from './EntrySplitFields.vue'
import { useEntrySplit } from './useEntrySplit'
import { usePartAmounts } from './usePartAmounts'
import { usePartFiling } from './usePartFiling'
import { sharedCostHomes } from '../../sharedCosts/presentation/sharedCostNames'
import { words as sharedCostWords } from '../../sharedCosts/presentation/words'
import LabelsAndEventFields from './LabelsAndEventFields.vue'
import { rememberLastAccount, startingAccount } from '../infrastructure/lastAccount'
import { words } from './words'
import { newTransfer } from '../domain/transfer'
import TransferToFields from './TransferToFields.vue'
import { positiveAmount, useTransferTyping } from './useTransferTyping'
import { useLabelsAndEvents } from './useLabelsAndEvents'
import { useEntrySides } from './useEntrySides'
import { newEntry, removeEntry, removeSplitOf, retypedEntry, writeEntry, writeTransfer } from '../application/entryWrites'
import { addInAppWords } from '../../links/presentation/addInApp'
import type { AddInApp } from '../../links/presentation/addInApp'
import AddInAppForm from '../../links/presentation/AddInAppForm.vue'
import EntryLinkField from '../../links/presentation/EntryLinkField.vue'
import { entryLink, entryNamed, SPENDING_ENTRY_NEW_ROUTE, SPENDING_TRANSACTIONS_ROUTE, transactionsLink } from '../../overview/presentation/spendingLinks'
import CountsUnderField from '../../payees/presentation/CountsUnderField.vue'
import PayeeField from '../../payees/presentation/PayeeField.vue'
import { usePayeeMemory } from '../../payees/presentation/usePayeeMemory'
import { words as payeeWords } from '../../payees/presentation/words'
import { lineFilingOf, lineRefilesOf, refiledReceiptLines } from '../../receipts/domain/receiptLines'
import type { LineFiling } from '../../receipts/domain/receiptLines'
import { words as screenWords } from '../../screenWords'
import { shortcutOffer } from '../../shortcuts/presentation/shortcutOffer'
import { useSpendingBooks } from '../../workbook/application/spendingStore'
import { beforeStartDay, takesNewRowsByHand } from '../../workbook/domain/account'
import type { Account } from '../../workbook/domain/account'
import { BY_DAYS } from '../../workbook/domain/event'
import type { EventChoice } from '../../workbook/domain/event'
import { transferCategoryOf } from '../../workbook/domain/category'
import type { Transaction } from '../../workbook/domain/transaction'
import { isSplit, itemizedRow, rowItemsOf } from '../../workbook/domain/rowItems'
import { words as spendingWords } from '../../words'
import { civilDate, parseCivilDate, today } from '../../../../shared/calendar/civilDate'
import type { CivilDate } from '../../../../shared/calendar/civilDate'
import { monthOf } from '../../../../shared/calendar/monthKey'
import { assistKeyKept } from '../../../../shared/ai/presentation/aiProvider'
import { absAccountMoney, negateAccountMoney } from '../../../../shared/money/accountMoney'
import type { AccountMoney } from '../../../../shared/money/accountMoney'
import type { UnitOfWork } from '../../../../shared/storage/application/repository'
import { amountForTyping } from '../../../../shared/money/typedAmount'
import type { RecordId } from '../../../../shared/storage/domain/recordId'
import { useRecordWrites } from '../../../../shared/storage/presentation/useRecordWrites'
import ChoiceButtons from '../../../../shared/ui/ChoiceButtons.vue'
import DayField from '../../../../shared/ui/DayField.vue'
import EditPage from '../../../../shared/ui/EditPage.vue'
import FormGrid from '../../../../shared/ui/FormGrid.vue'
import MoneyInput from '../../../../shared/ui/MoneyInput.vue'
import OptionalSelect from '../../../../shared/ui/OptionalSelect.vue'
import { detailsStateOf, useHeldRecord } from '../../../../shared/ui/detailsPage'
import { words as uiWords } from '../../../../shared/ui/words'
import { EURO } from '../../../../shared/money/currencyCode'
import { useTried } from '../../../../shared/ui/useTried'

/**
 * Adds an entry, or edits the one `?entry=` names, either leg of a transfer: money out of an account, money into one, or a move
 * between two of your accounts, typed as a positive amount, with its parts, its links to other apps, its receipt and Delete.
 * Save writes the entry with the parts it is split into in one write with one Undo.
 */
const store = useSpendingBooks()
const { state } = store
const writes = useRecordWrites(store)
const route = useRoute()
const page = useTemplateRef('page')

type EntryKind = 'out' | 'in' | 'transfer'

const adding = computed(() => route.path === SPENDING_ENTRY_NEW_ROUTE)
/** True while a write runs that the page leaves after, so the entry stays shown and the fields stay as typed. */
const writing = ref(false)
const { record: entry } = useHeldRecord(
  () => (adding.value || state.workbook === null ? null : entryNamed(state.workbook.transactions, route.query.entry)),
  () => writing.value,
)
const pageState = computed(() => detailsStateOf(state, adding.value || entry.value !== null))
const entryName = computed(() => (entry.value === null || entry.value.payee.trim() === '' ? screenWords.entry : entry.value.payee))
const back = computed(() => (entry.value === null ? { to: SPENDING_TRANSACTIONS_ROUTE, label: words.page.allEntries } : { to: entryLink(entry.value), label: entryName.value }))
const missing = { title: screenWords.entry, line: words.page.missing, description: words.page.missingHelp, icon: 'i-lucide-search-x' }

const accounts = computed(() => state.workbook?.accounts ?? [])
const categories = computed(() => state.workbook?.categories ?? [])
const transferCategory = computed(() => transferCategoryOf(categories.value))

const kind = ref<EntryKind>('out')
const amount = ref('')
const toAmount = ref('')
const lessArrived = ref(false)
const category = ref('')
const account = ref('')
const toAccount = ref('')
const date = ref('')
const payee = ref('')
const note = ref('')
/** The labels and event choice of an entry not split. A split one's parts keep theirs by the part's id. */
const labels = ref<readonly RecordId[]>([])
const event = ref<EventChoice>(BY_DAYS)
const day = computed(() => parseCivilDate(date.value))
const kit = useLabelsAndEvents(() => day.value)
const { labelling: keepsLabels, partLabels, partEvents, start, addCarried } = kit
/** Who an entry not split counts under, and each part of a split one by the part's id, blank for the entry's payee. */
const countsUnder = ref('')
const partPayees = ref<Record<string, string>>({})
/** The category and note of each receipt line by its id, which its heading follows and Save files the line under. */
const lineFilings = ref<Record<string, LineFiling>>({})
const lineRefiles = computed(() => lineRefilesOf(partFiling.filing.value.categories, partAmounts.retyped.value?.items ?? entryLines.value, lineFilings.value, partFiling.joining.value))
/** Why Save cannot file a changed receipt line under its category, by the line's id. */
const lineRefusals = computed(() => new Map([...lineRefiles.value.refused].map(([line, refusal]) => [line, words.split.refusals[refusal]])))
const { tried, markTried } = useTried()

/** The form's fields apart from Category as one text, to tell whether the person changed any since the page filled them. The link field compares Category itself. */
const formNow = computed(() =>
  JSON.stringify([
    kind.value,
    amount.value,
    toAmount.value,
    lessArrived.value,
    account.value,
    toAccount.value,
    date.value,
    payee.value,
    note.value,
    countsUnder.value,
    partPayees.value,
    labels.value,
    partLabels.value,
    event.value,
    partEvents.value,
    lineFilings.value,
    partAmounts.typed.value,
  ]),
)
const filledAs = ref('')
const filledCategory = ref('')
/** Whether the form holds changes apart from Category not saved yet, which leaving for Loans would lose. */
const edited = computed(() => formNow.value !== filledAs.value || splitting.value)
const changed = computed(() => edited.value || category.value !== filledCategory.value)

/** The entry's items: the one that holds all of its money, or what a receipt or you split it into. */
const entryLines = computed(() => (entry.value === null ? [] : rowItemsOf({ items: state.workbook?.items ?? [] })(entry.value)))
const split = computed(() => isSplit(entryLines.value))
const { accountOf, legs, rowOnFrom, rowOnTo, fromAccountFixed, toAccountFixed, fromBooked, toBooked, amountChange, sourceNote, bookedByBank } = useEntrySides(
  () => entry.value,
  () => kind.value === 'transfer',
  () => entryLines.value,
)
/** The shared costs the pickers offer beside the categories, and what a pick files a part under. */
const partFiling = usePartFiling(() => entryLines.value.map((line) => line.sharedCost))
const homes = computed(() => sharedCostHomes(state.workbook))
/** The one item of an entry not split, whose category and note the form edits. */
const wholeItem = computed(() => (split.value ? null : (entryLines.value[0] ?? null)))
const receipt = computed(() => (state.workbook?.receipts ?? []).find((held) => held.transaction === entry.value?.id) ?? null)

/** The currency of the account the saved entry is on, which its link compares with Loans' plan in. */
const entryCurrency = computed(() => (entry.value === null ? EURO : (accountOf(entry.value.account)?.currency ?? EURO)))

/** While set, the page adds a record in Loans or Company from the saved entry, and its Save adds and links. */
const addingInApp = ref<AddInApp | null>(null)
const addingInAppWords = computed(() => (addingInApp.value === null ? null : addInAppWords(addingInApp.value)))
const addingInAppSaving = ref(false)
const addInAppForm = useTemplateRef('addInAppForm')

/** The open accounts that take typed rows on the entry's day, and the ones the entry is already on, closed or filled by the bank or its file. */
const choosable = computed(() => {
  const own = new Set([entry.value?.account, ...(legs.value ?? []).map((leg) => leg.account)])
  return accounts.value.filter((candidate) => takesNewRowsByHand(candidate, day.value ?? today()) || own.has(candidate.id))
})
const accountItems = computed(() => choosable.value.map((candidate) => ({ label: candidate.name, value: candidate.id as string, description: candidate.currency })))

/** A row the bank booked keeps the way its money went, since out and in set the amount's sign. */
const kindOptions = computed(() => [
  ...(entry.value !== null && bookedByBank(entry.value)
    ? [entry.value.amount < 0 ? { value: 'out' as const, label: words.dialog.kinds.out } : { value: 'in' as const, label: words.dialog.kinds.in }]
    : [
        { value: 'out' as const, label: words.dialog.kinds.out },
        { value: 'in' as const, label: words.dialog.kinds.in },
      ]),
  ...(transferCategory.value !== null && (choosable.value.length > 1 || legs.value !== null) ? [{ value: 'transfer' as const, label: words.dialog.kinds.transfer }] : []),
])

const categoryItems = computed(() => (kind.value === 'transfer' ? [] : entryCategoryChoices(categories.value, kind.value, wholeItem.value?.category ?? null, { sharedCosts: partFiling.offers.value })))
const pickable = computed(() => new Set(categoryItems.value.flat().flatMap((choice) => (choice.value === undefined ? [] : [choice.value]))))
const memory = usePayeeMemory(category, () => pickable.value)

const from = computed(() => accountOf(account.value))
const to = computed(() => accountOf(toAccount.value))

/** Fills the fields once the books are read, and again for another entry, never over what the person typed or while a write runs. */
function fill(): void {
  const shown = entry.value
  const pair = legs.value
  const first = startingAccount(accounts.value, shown?.date ?? today())
  kind.value = pair !== null ? 'transfer' : shown === null || shown.amount < 0 ? 'out' : 'in'
  account.value = (pair?.[0] ?? shown)?.account ?? first?.id ?? ''
  toAccount.value = pair?.[1].account ?? choosable.value.find((candidate) => candidate.id !== account.value)?.id ?? ''
  amount.value = shown === null ? '' : amountForTyping(absAccountMoney((pair?.[0] ?? shown).amount))
  toAmount.value = pair === null ? '' : amountForTyping(absAccountMoney(pair[1].amount))
  lessArrived.value = false
  category.value = wholeItem.value?.sharedCost ?? wholeItem.value?.category ?? ''
  date.value = shown?.date ?? today()
  payee.value = shown?.payee ?? ''
  note.value = wholeItem.value?.note ?? ''
  countsUnder.value = wholeItem.value?.payee ?? ''
  partPayees.value = Object.fromEntries(entryLines.value.map((line) => [line.id, line.payee]))
  labels.value = wholeItem.value?.labels ?? []
  event.value = wholeItem.value?.event ?? BY_DAYS
  start(entryLines.value.map((line) => ({ part: line.id, labels: line.labels, event: line.event })))
  lineFilings.value = Object.fromEntries(entryLines.value.flatMap((line) => (line.receipt === null ? [] : [[line.id, lineFilingOf(line)]])))
  partAmounts.start()
  addingInApp.value = null
  splitting.value = false
  memory.start()
  filledAs.value = formNow.value
  filledCategory.value = category.value
}

/** A row stays on its own side as its kind changes: money in stays the To side of a transfer, and any row goes back to its account as a plain entry. */
watch(kind, (picked) => {
  if (memory.filled.value) memory.fill(payee.value, picked)
  const shown = entry.value
  if (shown === null || (picked === 'transfer' && legs.value !== null)) return
  if (picked !== 'transfer') {
    account.value = shown.account
  } else if (shown.amount > 0) {
    toAccount.value = shown.account
    account.value = choosable.value.find((candidate) => candidate.id !== shown.account)?.id ?? ''
    toAmount.value = amount.value
  }
})

const partAmounts = usePartAmounts(
  () => entry.value,
  () => entryLines.value,
  () => amountChange.value,
)
/** A split entry's amount follows the amounts typed for its parts. */
watch(partAmounts.retyped, (retyped) => {
  if (retyped !== null) amount.value = amountForTyping(absAccountMoney(retyped.row.amount))
})
const { twoCurrencies, feeOn, draft, fee, arrivedError } = useTransferTyping({ kind, from, to, rowOnFrom, rowOnTo, sent: amount, arrived: toAmount, lessArrived, day })

/** The entry's row as the fields type it, over the one on file or as a new one, which a split places its parts in. */
const typedRow = computed((): Transaction | null => {
  const typed = positiveAmount(amount.value)
  const on = day.value
  if (typed === null || from.value === null || on === null || kind.value === 'transfer') return null
  const typedEntry = newEntry({ account: from.value.id, date: on, amount: kind.value === 'out' ? negateAccountMoney(typed) : typed, payee: payee.value, category: null, note: '', labels: [] })
  return entry.value === null ? typedEntry.row : retypedEntry({ row: entry.value, items: entryLines.value }, typedEntry).row
})
/** The parts typed while the fields split the entry, which start at the entry's own or at its one item and a rest. */
const splitTyping = useEntrySplit({ held: () => entryLines.value, follows: () => amountChange.value === 'parts', row: () => typedRow.value, amount: () => positiveAmount(amount.value) }, kit)
const { splitting, parts: splitParts, payees: splitPayees, payeesOpen: splitPayeesOpen } = splitTyping
watch(
  () => (splitting.value && splitTyping.whole.value === null ? splitTyping.sum.value : null),
  (sum) => {
    if (sum !== null) amount.value = amountForTyping(sum)
  },
)

function beginSplit(): void {
  splitTyping.begin({ item: wholeItem.value?.id ?? null, category: category.value, note: note.value, payee: countsUnder.value, labels: labels.value, event: event.value })
}

/** Whether the account can be picked while an open account is left off the list because the bank fills it. */
const bankAccountsHidden = computed(() => !fromAccountFixed.value && !split.value && accounts.value.some((candidate) => !candidate.closed && !choosable.value.includes(candidate)))

/** Labels go on the parts of a file moved to items, and not on a transfer here, whose legs are labelled by selecting them on Entries. */
const labelling = computed(() => keepsLabels.value && kind.value !== 'transfer')
/** Whether the fields file the entry as one item: not split, and not being split. */
const whole = computed(() => !split.value && !splitting.value)

function openedAfter(on: CivilDate, onAccount: Account | null): string | null {
  return onAccount !== null && beforeStartDay(onAccount, on) ? words.dialog.beforeOpened(onAccount.openedOn) : null
}

const errors = computed(() => ({
  amount: positiveAmount(amount.value) === null ? words.dialog.anAmount : null,
  toAmount: arrivedError.value,
  category:
    kind.value !== 'transfer' && whole.value && category.value !== '' && !pickable.value.has(category.value)
      ? words.dialog.pickCategory
      : whole.value && partFiling.joins(category.value) && wholeItem.value?.link != null
        ? sharedCostWords.unlinkFirst
        : null,
  account: from.value === null ? words.dialog.pickAccount : null,
  toAccount: kind.value === 'transfer' && (to.value === null || to.value.id === from.value?.id) ? words.dialog.otherAccount : null,
  lines: splitting.value ? null : ([...lineRefusals.value.values()][0] ?? entryLines.value.map(partAmounts.errorOf).find((error) => error !== null) ?? null),
  split: splitting.value && (splitTyping.outcome.value === null || 'refused' in splitTyping.outcome.value) ? (splitTyping.refusal.value ?? words.split.refusals['unknown-category']) : null,
  date: day.value === null ? spendingWords.form.aDate(civilDate(2026, 3, 15)) : (openedAfter(day.value, from.value) ?? (kind.value === 'transfer' ? openedAfter(day.value, to.value) : null)),
}))

/** Writes, holding the entry and the fields as they are until the page leaves, and leaves once the write lands. */
async function writeAndLeave(write: () => Promise<boolean>, leave: () => void): Promise<void> {
  writing.value = true
  if (await write()) leave()
  else writing.value = false
}

async function save(): Promise<void> {
  markTried()
  const typed = positiveAmount(amount.value)
  const fromAccount = from.value
  const on = day.value
  if (Object.values(errors.value).some((error) => error !== null) || typed === null || fromAccount === null || on === null) return
  const signed = kind.value === 'out' ? negateAccountMoney(typed) : typed
  const work = kind.value === 'transfer' ? transferWrite() : splitting.value ? splitTyping.writeOf(entry.value === null) : entryWrite(fromAccount, signed, on)
  if (work === null) return
  const shown = entry.value
  const filed = shown === null && kind.value !== 'transfer' && !splitting.value ? categories.value.find((candidate) => candidate.id === category.value) : undefined
  const typedEntry = filed === undefined ? null : { account: fromAccount.id, payee: payee.value, amount: signed, category: filed.id, note: note.value, labels: labels.value }
  const follow = typedEntry === null ? {} : shortcutOffer(state.workbook, () => state.records, writes, typedEntry, on)
  await writeAndLeave(
    () => writes.write(shown === null ? words.dialog.added : words.dialog.saved, work, { failedTitle: shown === null ? spendingWords.form.notAdded : spendingWords.form.notSaved, ...follow }),
    () => {
      rememberLastAccount(fromAccount)
      page.value?.leave(shown === null ? SPENDING_TRANSACTIONS_ROUTE : entryLink(shown))
    },
  )
}

/** One entry of the signed amount added, or changed in place, which drops the other leg of what was a transfer. */
function entryWrite(fromAccount: Account, signed: AccountMoney, on: CivilDate): ((unit: UnitOfWork) => void) | null {
  const filing = partFiling.filing.value
  const filed = category.value === '' ? { category: null, sharedCost: null } : partFiling.fieldsOf(category.value)
  const records = state.records
  if ((filed === null && !split.value) || records === null) return null
  const typedEntry = newEntry({
    account: fromAccount.id,
    date: on,
    amount: signed,
    payee: payee.value,
    category: filed?.category ?? null,
    sharedCost: filed?.sharedCost ?? null,
    note: note.value,
    labels: split.value ? [] : labels.value,
    event: event.value,
    countsUnder: countsUnder.value,
  })
  const lines = refiledReceiptLines(filing.categories, partAmounts.retyped.value?.items ?? entryLines.value, lineRefiles.value.refiles)
  if ('refused' in lines) return null
  const parts = split.value
    ? lines.map((part) => ({ ...part, labels: partLabels.value[part.id] ?? part.labels, event: partEvents.value[part.id] ?? part.event, payee: partPayees.value[part.id] ?? part.payee }))
    : typedEntry.items
  const before = entry.value === null ? null : { row: entry.value, items: entryLines.value }
  const other = legs.value?.find((leg) => leg.id !== before?.row.id) ?? null
  const carried = new Set(parts.flatMap((part) => part.labels))
  return (unit) => {
    addCarried(unit, carried)
    filing.addFor(unit, parts)
    writeEntry(unit, records, before, { row: typedEntry.row, items: parts }, other)
  }
}

/** Both legs in one write: added, changed in place, or a plain entry turned into the money-out leg with the other leg beside it. */
function transferWrite(): ((unit: UnitOfWork) => void) | null {
  const fixed = transferCategory.value
  const typed = draft.value
  const on = day.value
  if (typed === null || fixed === null || on === null) return null
  const transfer = newTransfer(typed, { date: on, note: note.value, category: fixed.id }, categories.value, words.dialog.fee)
  const records = state.records
  const book = state.workbook
  if ('refused' in transfer || records === null || book === null) return null
  const before = entry.value === null ? null : itemizedRow(book, entry.value)
  const pair = legs.value
  const itemizedPair = pair === null ? null : ([itemizedRow(book, pair[0]), itemizedRow(book, pair[1])] as const)
  return (unit) => writeTransfer(unit, records, before, itemizedPair, transfer)
}

/** Takes off the parts you split the entry into, or the receipt and its lines, so the entry goes back to one part under the category most of its money was in, and leaves the page. */
async function removeSplit(title: string, key: 'remove-split' | 'remove-receipt'): Promise<void> {
  const shown = entry.value
  const records = state.records
  if (shown === null || records === null) return
  await writeAndLeave(
    () => writes.write(title, (unit) => removeSplitOf(unit, records, shown), { key, failedTitle: spendingWords.form.notSaved }),
    () => page.value?.leave(entryLink(shown)),
  )
}

/** Leaves for the entry's page once a link written on the page lands, as the link's own toast offers its Undo. */
function linked(): void {
  const shown = entry.value
  if (shown === null) return
  writing.value = true
  page.value?.leave(entryLink(shown))
}

async function remove(): Promise<void> {
  const shown = entry.value
  const records = state.records
  if (shown === null || records === null) return
  await writeAndLeave(
    () => writes.write(words.dialog.deleted, (unit) => removeEntry(unit, records, shown), { key: 'delete', failedTitle: spendingWords.form.notDeleted }),
    () => page.value?.leaveTo(transactionsLink(monthOf(shown.date))),
  )
}

watch(
  () => [state.workbook !== null, entry.value?.id ?? null, adding.value] as const,
  ([read]) => {
    if (read && !writing.value) fill()
  },
  { immediate: true },
)
</script>

<template>
  <EditPage
    ref="page"
    :back="back"
    :state="pageState"
    :title="addingInAppWords?.open ?? (adding ? words.dialog.addTitle : words.dialog.editTitle)"
    :description="addingInAppWords?.help ?? (adding ? words.dialog.description : entryName)"
    :missing="missing"
    form-id="spending-entry"
    :changed="changed && !writing"
    :save-label="addingInAppWords?.save ?? (adding ? words.dialog.add : words.dialog.save)"
    :save-icon="addingInApp !== null ? 'i-lucide-link' : adding ? 'i-lucide-plus' : 'i-lucide-save'"
    :loading="addingInApp !== null ? addingInAppSaving : writes.saving('save')"
    :disabled="addingInApp !== null ? addingInAppSaving || writes.refused.value : writes.busy.value || writes.refused.value"
    :test-id="addingInApp === null ? 'spending-entry' : `spending-add-to-${addingInApp.app}`"
    class="max-w-measure"
    data-testid="spending-entry-edit-page"
    @save="addingInApp === null ? save() : addInAppForm?.save()"
  >
    <AddInAppForm
      v-if="addingInApp !== null && entry !== null"
      ref="addInAppForm"
      v-model:saving="addingInAppSaving"
      :entry="entry"
      :split="split"
      :currency="entryCurrency"
      :adding="addingInApp"
      :categories="categories"
      @linked="linked"
    />
    <FormGrid v-else data-testid="spending-entry-fields">
      <UFormField v-if="whole" :label="words.dialog.kind" class="sm:col-span-2">
        <ChoiceButtons v-model="kind" :options="kindOptions" :label="words.dialog.kind" data-testid="spending-entry-kind" />
      </UFormField>
      <p v-if="sourceNote !== ''" class="type-caption sm:col-span-2" data-testid="spending-entry-source-note">{{ sourceNote }}</p>
      <UFormField :label="words.dialog.amountIn(from?.currency ?? '')" :help="partAmounts.editable.value ? words.dialog.partsAddUp : ''" :error="(tried && errors.amount) || false">
        <MoneyInput v-model="amount" :placeholder="spendingWords.form.amountPlaceholder" :disabled="amountChange !== 'whole'" class="w-full" data-testid="spending-entry-amount" />
      </UFormField>
      <UFormField
        :label="kind === 'transfer' ? words.dialog.fromAccount : words.dialog.account"
        :help="bankAccountsHidden ? words.dialog.bankAccountsHidden : ''"
        :error="(tried && errors.account) || false"
      >
        <USelect v-model="account" :items="accountItems" :disabled="fromAccountFixed || split" class="w-full" data-testid="spending-entry-account" />
      </UFormField>
      <TransferToFields
        v-if="kind === 'transfer'"
        v-model:to-account="toAccount"
        v-model:to-amount="toAmount"
        v-model:less-arrived="lessArrived"
        :items="accountItems"
        :to="to"
        :two-currencies="twoCurrencies"
        :fee-on="feeOn"
        :fee="fee"
        :to-fixed="toAccountFixed"
        :to-booked="toBooked"
        :errors="errors"
        :tried="tried"
      />
      <template v-else>
        <UFormField :label="words.dialog.payee">
          <PayeeField v-model="payee" @update:model-value="memory.fill($event, kind)" />
        </UFormField>
        <UFormField
          v-if="whole"
          :label="words.dialog.category"
          :help="memory.filled.value ? payeeWords.filledFromPayee : ''"
          :error="(tried && errors.category) || false"
          :ui="{ container: 'flex flex-col' }"
        >
          <OptionalSelect
            v-model="category"
            :items="categoryItems"
            :none="words.dialog.noCategory"
            :search="words.dialog.findCategory"
            :clearable="wholeItem?.link == null"
            class="w-full"
            data-testid="spending-entry-category"
            @update:model-value="memory.pickedByHand"
          />
          <CountsUnderField v-model="countsUnder" :entry-payee="payee" :name="words.dialog.countsUnder" class="order-last mt-1" />
        </UFormField>
      </template>
      <UFormField :label="words.dialog.date" :error="(tried && errors.date) || false">
        <DayField v-model="date" :disabled="fromBooked || toBooked" class="w-full" data-testid="spending-entry-date" />
      </UFormField>
      <UFormField v-if="whole" :label="spendingWords.form.note" :class="twoCurrencies || (feeOn !== null && !lessArrived) ? '' : 'sm:col-span-2'">
        <UInput v-model="note" class="w-full" data-testid="spending-entry-note" />
      </UFormField>
      <LabelsAndEventFields v-if="labelling && whole" v-model:labels="labels" v-model:event="event" :kit="kit" :part="null" :filed-under="category" testid="spending-entry" />
      <EntryLinkField
        v-if="entry !== null && !splitting"
        v-model:category="category"
        :entry="entry"
        :lines="entryLines"
        :currency="entryCurrency"
        :receipt="receipt !== null"
        :categories="categories"
        :linkable="legs === null && kind !== 'transfer'"
        :edited="edited"
        @done="linked"
        @add="addingInApp = $event"
      />
      <template v-if="splitting">
        <EntrySplitFields
          v-model:parts="splitParts"
          v-model:payees="splitPayees"
          v-model:payees-open="splitPayeesOpen"
          :typing="splitTyping"
          :kit="kit"
          :out="kind === 'out'"
          :currency="from?.currency ?? EURO"
          :payee="payee"
          :tried="tried"
        />
        <div class="sm:col-span-2">
          <UButton
            :label="split ? words.split.keepParts : words.split.keepWhole"
            icon="i-lucide-undo-2"
            color="neutral"
            variant="outline"
            data-testid="spending-entry-keep-whole"
            @click="splitting = false"
          />
        </div>
      </template>
      <EntryLinesField
        v-else-if="split"
        v-model:filings="lineFilings"
        v-model:payees="partPayees"
        :lines="lineRefiles.lines"
        :filing-categories="partFiling.filing.value.categories"
        :categories="categories"
        :shared-costs="partFiling.offers.value"
        :homes="homes"
        :currency="from?.currency ?? EURO"
        :entry-payee="payee"
        :parts="partAmounts"
        :kit="kit"
        :labelling="labelling"
        :receipt="receipt"
        :refusals="lineRefusals"
        :tried="tried"
        @change="beginSplit"
        @remove="removeSplit"
      />
      <div v-else-if="legs === null && kind !== 'transfer'" class="sm:col-span-2">
        <UButton :label="words.split.action" icon="i-lucide-split" color="neutral" variant="outline" data-testid="spending-entry-split" @click="beginSplit" />
      </div>
      <EntryPersonFlag v-if="entry !== null && assistKeyKept && kind !== 'transfer'" :entry="entry" />
    </FormGrid>
    <template #start>
      <UButton
        v-if="addingInApp !== null"
        :label="uiWords.back"
        icon="i-lucide-arrow-left"
        color="neutral"
        variant="ghost"
        :disabled="addingInAppSaving"
        :data-testid="`spending-add-to-${addingInApp.app}-back`"
        @click="addingInApp = null"
      />
      <UButton
        v-else-if="entry !== null"
        :label="words.dialog.delete"
        icon="i-lucide-trash-2"
        color="error"
        variant="ghost"
        :loading="writes.saving('delete')"
        :disabled="writes.busy.value || writes.refused.value"
        data-testid="spending-entry-delete"
        @click="remove"
      />
    </template>
  </EditPage>
</template>
