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
import { useEntryFields } from './useEntryFields'
import { useEntrySplit } from './useEntrySplit'
import type { EntryDraft } from './useEntrySplit'
import { usePartFiling } from './usePartFiling'
import { words as sharedCostWords } from '../../sharedCosts/presentation/words'
import LabelsAndEventFields from './LabelsAndEventFields.vue'
import { rememberLastAccount, startingAccount } from '../infrastructure/lastAccount'
import { words } from './words'
import { newTransfer } from '../domain/transfer'
import TransferToFields from './TransferToFields.vue'
import { positiveAmount, useTransferTyping } from './useTransferTyping'
import { useEntrySides } from './useEntrySides'
import { addLinkedEntry, newEntry, removeEntry, removeSplitOf, retypedEntry, writeEntry, writeTransfer } from '../application/entryWrites'
import type { ShownTarget } from '../../links/application/linkTargets'
import type { LinkStep } from '../../links/application/linkWithRecord'
import type { LinkTarget } from '../../links/domain/linkTarget'
import { addInAppWords } from '../../links/presentation/addInApp'
import type { AddInApp } from '../../links/presentation/addInApp'
import AddInAppForm from '../../links/presentation/AddInAppForm.vue'
import EntryLinkField from '../../links/presentation/EntryLinkField.vue'
import { words as linkWords } from '../../links/presentation/words'
import { entryLink, entryNamed, SPENDING_ENTRY_NEW_ROUTE, SPENDING_TRANSACTIONS_ROUTE, transactionsLink } from '../../overview/presentation/spendingLinks'
import CountsUnderField from '../../payees/presentation/CountsUnderField.vue'
import PayeeField from '../../payees/presentation/PayeeField.vue'
import { usePayeeMemory } from '../../payees/presentation/usePayeeMemory'
import { words as payeeWords } from '../../payees/presentation/words'
import { lineRefilesOf, refiledReceiptLines } from '../../receipts/domain/receiptLines'
import { words as screenWords } from '../../screenWords'
import { shortcutOffer } from '../../shortcuts/presentation/shortcutOffer'
import { useSpendingBooks } from '../../workbook/application/spendingStore'
import { beforeStartDay } from '../../workbook/domain/account'
import type { Account } from '../../workbook/domain/account'
import { transferCategoryOf } from '../../workbook/domain/category'
import type { Transaction } from '../../workbook/domain/transaction'
import { isSplit, itemizedRow, rowItemsOf } from '../../workbook/domain/rowItems'
import { words as spendingWords } from '../../words'
import { civilDate, today } from '../../../../shared/calendar/civilDate'
import type { CivilDate } from '../../../../shared/calendar/civilDate'
import { monthOf } from '../../../../shared/calendar/monthKey'
import { assistKeyKept } from '../../../../shared/ai/presentation/aiProvider'
import { negateAccountMoney } from '../../../../shared/money/accountMoney'
import type { UnitOfWork } from '../../../../shared/storage/application/repository'
import { amountForTyping } from '../../../../shared/money/typedAmount'
import { newRecordId } from '../../../../shared/storage/domain/recordId'
import { useRecordWrites } from '../../../../shared/storage/presentation/useRecordWrites'
import { language } from '../../../../shared/text/language'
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
 * Save writes the entry with the parts it is split into and, for a new entry, the record it is linked to in one write with one Undo.
 */
const store = useSpendingBooks()
const { state } = store
const writes = useRecordWrites(store)
const route = useRoute()
const page = useTemplateRef('page')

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

const accounts = computed(() => state.workbook?.accounts ?? [])
const categories = computed(() => state.workbook?.categories ?? [])
const transferCategory = computed(() => transferCategoryOf(categories.value))

const fields = useEntryFields()
const { kind, amount, toAmount, lessArrived, category, account, toAccount, date, payee, note, labels, event, countsUnder, partPayees, lineFilings, day, kit } = fields
const { labelling: keepsLabels, partLabels, partEvents } = kit
const lineRefiles = computed(() => lineRefilesOf(partFiling.filing.value.categories, entryLines.value, lineFilings.value, partFiling.joining.value))
/** Why Save cannot file a changed receipt line under its category, by the line's id. */
const lineRefusals = computed(() => new Map([...lineRefiles.value.refused].map(([line, refusal]) => [line, words.split.refusals[refusal]])))
const { tried, markTried } = useTried()
/** The id a new entry keeps while it is typed, so a link that names its parts still names them once it is written. */
const draftId = newRecordId()

const formNow = computed(() => JSON.stringify([fields.typedNow.value, splitting.value ? [splitParts.value, splitPayees.value] : null]))
const filled = ref({ form: '', category: '' })
/** Whether the form holds changes apart from Category not saved yet, which leaving for Loans would lose. */
const edited = computed(() => formNow.value !== filled.value.form)
const changed = computed(() => edited.value || category.value !== filled.value.category)

/** The entry's items: the one that holds all of its money, or what a receipt or you split it into. */
const entryLines = computed(() => (entry.value === null ? [] : rowItemsOf({ items: state.workbook?.items ?? [] })(entry.value)))
const split = computed(() => isSplit(entryLines.value))
const { accountOf, legs, rowOnFrom, rowOnTo, fromAccountFixed, toAccountFixed, fromBooked, toBooked, amountChange, sourceNote, choosable, accountItems, kindOptions } = useEntrySides({
  entry: () => entry.value,
  transfer: () => kind.value === 'transfer',
  lines: () => entryLines.value,
  day: () => day.value,
})
/** Whether the account can be picked while an open account is left off the list because the bank fills it. */
const bankAccountsHidden = computed(() => !fromAccountFixed.value && !split.value && accounts.value.some((candidate) => !candidate.closed && !choosable.value.includes(candidate)))
/** The shared costs the pickers offer beside the categories, and what a pick files a part under. */
const partFiling = usePartFiling(() => entryLines.value.map((line) => line.sharedCost))
/** The one item of an entry not split, whose category and note the form edits. */
const wholeItem = computed(() => (split.value ? null : (entryLines.value[0] ?? null)))
const receipt = computed(() => (state.workbook?.receipts ?? []).find((held) => held.transaction === entry.value?.id) ?? null)
/** Whether the entry is split into parts you typed, which open in the parts editor as on Add, rather than a receipt's lines or the parts a loan link fixed. */
const splitByHand = computed(() => split.value && receipt.value === null && !entryLines.value.some((line) => line.splitByLink))

/** While set, the page adds a record in Loans or Company and links the entry to it, and its Save adds and links. */
const addingInApp = ref<AddInApp | null>(null)
const addingInAppWords = computed(() => (addingInApp.value === null ? null : addInAppWords(addingInApp.value)))
const addingInAppSaving = ref(false)
const addInAppForm = useTemplateRef('addInAppForm')
/** The record a new entry is linked to as Save adds it, picked in the link field, or null. */
const linkPick = ref<ShownTarget | null>(null)

const categoryItems = computed(() => (kind.value === 'transfer' ? [] : entryCategoryChoices(categories.value, kind.value, wholeItem.value?.category ?? null, { sharedCosts: partFiling.offers.value })))
const pickable = computed(() => new Set(categoryItems.value.flat().flatMap((choice) => (choice.value === undefined ? [] : [choice.value]))))
const memory = usePayeeMemory(category, () => pickable.value)

const from = computed(() => accountOf(account.value))
const to = computed(() => accountOf(toAccount.value))
/** The currency of the entry's account, which its link compares with Loans' plan in. */
const entryCurrency = computed(() => (entry.value === null ? (from.value?.currency ?? EURO) : (accountOf(entry.value.account)?.currency ?? EURO)))

/** Fills the fields once the books are read, and again for another entry, never over what the person typed or while a write runs. */
function fill(): void {
  fields.fill({
    entry: entry.value,
    legs: legs.value,
    lines: entryLines.value,
    whole: wholeItem.value,
    firstAccount: startingAccount(accounts.value, entry.value?.date ?? today())?.id ?? '',
    otherAccount: (picked) => choosable.value.find((candidate) => candidate.id !== picked)?.id ?? '',
  })
  addingInApp.value = null
  linkPick.value = null
  splitting.value = false
  if (splitByHand.value) beginSplit()
  memory.start()
  filled.value = { form: formNow.value, category: category.value }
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

const { twoCurrencies, feeOn, draft, fee, arrivedError } = useTransferTyping({ kind, from, to, rowOnFrom, rowOnTo, sent: amount, arrived: toAmount, lessArrived, day })

/** The amount typed, signed as money out or in, or null while it does not read. */
const signedAmount = computed(() => {
  const typed = positiveAmount(amount.value)
  return typed === null || kind.value !== 'out' ? typed : negateAccountMoney(typed)
})
/** The entry's row as the fields type it, over the one on file or as a new one, which a split places its parts in. */
const typedRow = computed((): Transaction | null => {
  const signed = signedAmount.value
  const on = day.value
  if (signed === null || from.value === null || on === null || kind.value === 'transfer') return null
  const typedEntry = newEntry({ account: from.value.id, date: on, amount: signed, payee: payee.value, category: null, note: '', labels: [] }, () => draftId)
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

/** The plain entry as the fields type it, over the one on file or as a new one, or null while a field does not read. A split one keeps its parts as typed. */
const typedDraft = computed((): EntryDraft | null => {
  const signed = signedAmount.value
  const fromAccount = from.value
  const on = day.value
  if (kind.value === 'transfer' || signed === null || fromAccount === null || on === null) return null
  if (splitting.value) return splitTyping.draft.value
  const filing = partFiling.filing.value
  const filed = category.value === '' ? { category: null, sharedCost: null } : partFiling.fieldsOf(category.value)
  if (filed === null && !split.value) return null
  const typedEntry = newEntry(
    {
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
    },
    () => draftId,
  )
  const lines = refiledReceiptLines(filing.categories, entryLines.value, lineRefiles.value.refiles)
  if ('refused' in lines) return null
  const parts = split.value
    ? lines.map((part) => ({ ...part, labels: partLabels.value[part.id] ?? part.labels, event: partEvents.value[part.id] ?? part.event, payee: partPayees.value[part.id] ?? part.payee }))
    : typedEntry.items
  const carried = new Set(parts.flatMap((part) => part.labels))
  return {
    entry: { row: typedEntry.row, items: parts },
    prepare: (unit) => {
      kit.addCarried(unit, carried)
      filing.addFor(unit, parts)
    },
  }
})
/** The entry the link field links: the saved one, or the new one as typed. */
const linkedEntry = computed(() => (entry.value === null ? (typedDraft.value?.entry ?? null) : { row: entry.value, items: entryLines.value }))
const linkPlace = computed(() => ({ currency: entryCurrency.value, categories: categories.value, language, notes: linkWords.notes }))

/** Labels go on the parts of a file moved to items, and not on a transfer here, whose legs are labelled by selecting them on Entries. */
const labelling = computed(() => keepsLabels.value && kind.value !== 'transfer')
/** Whether the fields file the entry as one item: not split, and not being split. */
const whole = computed(() => !split.value && !splitting.value)
/** Note takes a row of its own when the fields above it fill their rows, as on a transfer with neither an arrived amount nor the fee switch. Money in or out has Category, which leaves Date for Note to sit beside. */
const noteTakesRow = computed(() => kind.value === 'transfer' && !twoCurrencies.value && (feeOn.value === null || lessArrived.value))

function openedAfter(on: CivilDate, onAccount: Account | null): string | null {
  return onAccount !== null && beforeStartDay(onAccount, on) ? words.dialog.beforeOpened(onAccount.openedOn) : null
}

const errors = computed(() => ({
  amount: positiveAmount(amount.value) === null ? words.dialog.anAmount : null,
  toAmount: arrivedError.value,
  category:
    kind.value !== 'transfer' && whole.value && category.value !== '' && !pickable.value.has(category.value)
      ? words.split.refusals['unknown-category']
      : whole.value && partFiling.joins(category.value) && wholeItem.value?.link != null
        ? sharedCostWords.unlinkFirst
        : null,
  account: from.value === null ? words.dialog.pickAccount : null,
  toAccount: kind.value === 'transfer' && (to.value === null || to.value.id === from.value?.id) ? words.dialog.otherAccount : null,
  lines: splitting.value ? null : ([...lineRefusals.value.values()][0] ?? null),
  split: splitting.value && (splitTyping.outcome.value === null || 'refused' in splitTyping.outcome.value) ? (splitTyping.refusal.value ?? words.split.refusals['unknown-category']) : null,
  date: day.value === null ? spendingWords.form.aDate(civilDate(2026, 3, 15)) : (openedAfter(day.value, from.value) ?? (kind.value === 'transfer' ? openedAfter(day.value, to.value) : null)),
}))
const valid = computed(() => Object.values(errors.value).every((error) => error === null))

/** Writes, holding the entry and the fields as they are until the page leaves, and leaves once the write lands. */
async function writeAndLeave(write: () => Promise<boolean>, leave: () => void): Promise<void> {
  writing.value = true
  if (await write()) leave()
  else writing.value = false
}

async function save(): Promise<void> {
  markTried()
  const fromAccount = from.value
  const on = day.value
  const signed = signedAmount.value
  if (!valid.value || fromAccount === null || on === null || signed === null) return
  const shown = entry.value
  const work = kind.value === 'transfer' ? transferWrite() : shown === null ? addWrite() : splitting.value ? splitTyping.writeOf() : changeWrite(shown)
  if (work === null) return
  const filed = shown === null && kind.value !== 'transfer' && !splitting.value && linkPick.value === null ? categories.value.find((candidate) => candidate.id === category.value) : undefined
  const offered = filed === undefined ? null : { account: fromAccount.id, payee: payee.value, amount: signed, category: filed.id, note: note.value, labels: labels.value }
  const follow = offered === null ? {} : shortcutOffer(state.workbook, () => state.records, writes, offered, on)
  await writeAndLeave(
    () => writes.write(shown === null ? words.dialog.added : words.dialog.saved, work, { failedTitle: shown === null ? spendingWords.form.notAdded : spendingWords.form.notSaved, ...follow }),
    () => {
      rememberLastAccount(fromAccount)
      page.value?.leave(shown === null ? SPENDING_TRANSACTIONS_ROUTE : entryLink(shown))
    },
  )
}

/** The new entry added as typed, in its parts and linked to the record picked for it, in one write. */
function addWrite(): ((unit: UnitOfWork) => void) | null {
  const typed = typedDraft.value
  const target = linkPick.value
  const records = state.records
  if (typed === null || records === null) return null
  return (unit) => {
    typed.prepare(unit)
    if (target === null) writeEntry(unit, records, null, typed.entry, null)
    else addLinkedEntry(unit, records, typed.entry, target, linkPlace.value)
  }
}

/** The new entry added as typed and linked to the record just added in another app, in the Spending write that Undo takes back with that record. */
const addLinked: LinkStep<LinkTarget> = (unit, records, _row, target, place) => {
  const typed = typedDraft.value
  if (typed === null) throw new Error('The entry no longer reads as typed.')
  typed.prepare(unit)
  addLinkedEntry(unit, records, typed.entry, target, place)
}

/** The saved entry changed in place as typed, which drops the other leg of what was a transfer. */
function changeWrite(shown: Transaction): ((unit: UnitOfWork) => void) | null {
  const typed = typedDraft.value
  const records = state.records
  if (typed === null || records === null) return null
  const other = legs.value?.find((leg) => leg.id !== shown.id) ?? null
  return (unit) => {
    typed.prepare(unit)
    writeEntry(unit, records, { row: shown, items: entryLines.value }, typed.entry, other)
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

/** Opens Add to Loans or Add to Company, once a new entry's fields read, since its Save adds the entry too. */
function addInApp(picked: AddInApp): void {
  if (entry.value === null) markTried()
  if (entry.value !== null || valid.value) addingInApp.value = picked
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

/** Leaves once a link written on the page lands, as the link's own toast offers its Undo: for the entry's page, or for Entries once a new entry is added with it. */
function linked(): void {
  writing.value = true
  page.value?.leave(entry.value === null ? SPENDING_TRANSACTIONS_ROUTE : entryLink(entry.value))
}

/** Adds the record in Loans or Company and links the entry to it, holding the entry while the books read the write again. */
async function saveInApp(): Promise<void> {
  const form = addInAppForm.value
  if (form !== null) await writeAndLeave(() => form.save(), linked)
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

// Separate sources, so a sync that brings the books back with the same entry keeps what is typed.
watch(
  [() => state.workbook !== null, () => entry.value?.id ?? null, adding],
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
    :missing="{ title: screenWords.entry, line: words.page.missing, description: words.page.missingHelp, icon: 'i-lucide-search-x' }"
    form-id="spending-entry"
    :changed="changed && !writing"
    :adding="adding"
    :other-save="addingInAppWords === null ? null : { label: addingInAppWords.save, icon: 'i-lucide-link', color: 'primary' }"
    :loading="addingInApp !== null ? addingInAppSaving : writes.saving('save')"
    :disabled="addingInApp !== null ? addingInAppSaving || writes.refused.value : writes.busy.value || writes.refused.value"
    :test-id="addingInApp === null ? 'spending-entry' : `spending-add-to-${addingInApp.app}`"
    class="max-w-measure"
    data-testid="spending-entry-edit-page"
    @save="addingInApp === null ? save() : saveInApp()"
  >
    <AddInAppForm
      v-if="addingInApp !== null && linkedEntry !== null"
      ref="addInAppForm"
      v-model:saving="addingInAppSaving"
      :entry="linkedEntry.row"
      :split="isSplit(linkedEntry.items)"
      :currency="entryCurrency"
      :adding="addingInApp"
      :categories="categories"
      :link="entry === null ? addLinked : undefined"
    />
    <FormGrid v-else data-testid="spending-entry-fields">
      <UFormField v-if="whole" :label="words.dialog.kind" class="sm:col-span-2">
        <ChoiceButtons v-model="kind" :options="kindOptions" :label="words.dialog.kind" data-testid="spending-entry-kind" />
      </UFormField>
      <p v-if="sourceNote !== ''" class="type-aside sm:col-span-2" data-testid="spending-entry-source-note">{{ sourceNote }}</p>
      <UFormField :label="spendingWords.form.amountIn(from?.currency ?? '')" :help="amountChange === 'parts' ? words.dialog.partsAddUp : ''" :error="(tried && errors.amount) || false">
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
      <UFormField v-if="whole" :label="spendingWords.form.note" :class="{ 'sm:col-span-2': noteTakesRow }">
        <UInput v-model="note" class="w-full" data-testid="spending-entry-note" />
      </UFormField>
      <LabelsAndEventFields v-if="labelling && whole" v-model:labels="labels" v-model:event="event" :kit="kit" :part="null" :filed-under="category" testid="spending-entry" />
      <EntryLinkField
        v-if="linkedEntry !== null"
        v-model:category="category"
        v-model:target="linkPick"
        :entry="linkedEntry.row"
        :lines="linkedEntry.items"
        :currency="entryCurrency"
        :receipt="receipt !== null"
        :categories="categories"
        :linkable="legs === null && kind !== 'transfer'"
        :edited="edited"
        :adding="entry === null"
        @done="linked"
        @add="addInApp"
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
        <div v-if="!split" class="sm:col-span-2">
          <UButton :label="words.split.keepWhole" icon="i-lucide-undo-2" color="neutral" variant="outline" data-testid="spending-entry-keep-whole" @click="splitting = false" />
        </div>
      </template>
      <EntryLinesField
        v-else-if="split"
        v-model:filings="lineFilings"
        v-model:payees="partPayees"
        :lines="lineRefiles.lines"
        :categories="categories"
        :shared-costs="partFiling.offers.value"
        :out="kind === 'out'"
        :currency="from?.currency ?? EURO"
        :entry-payee="payee"
        :kit="kit"
        :labelling="labelling"
        :receipt="receipt"
        :refusals="lineRefusals"
        :tried="tried"
        @remove="removeSplit"
      />
      <div v-else-if="legs === null && kind !== 'transfer'" class="sm:col-span-2">
        <UButton :label="words.split.action" icon="i-lucide-split" color="neutral" variant="outline" data-testid="spending-entry-split" @click="beginSplit" />
      </div>
      <div v-if="split && receipt === null" class="sm:col-span-2">
        <UButton
          :label="words.split.remove"
          icon="i-lucide-x"
          color="neutral"
          variant="outline"
          :loading="writes.saving('remove-split')"
          :disabled="writes.refused.value"
          data-testid="spending-entry-remove-split"
          @click="removeSplit(words.split.removed, 'remove-split')"
        />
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
