<script setup lang="ts">
import { computed, ref, useId, useTemplateRef, watch } from 'vue'
import { onBeforeRouteLeave, useRoute, useRouter } from 'vue-router'
import type { RouteLocationNormalized } from 'vue-router'
import UButton from '@nuxt/ui/components/Button.vue'
import UFormField from '@nuxt/ui/components/FormField.vue'
import UInput from '@nuxt/ui/components/Input.vue'
import USelect from '@nuxt/ui/components/Select.vue'

import { entryCategoryChoices } from './categoryChoices'
import EntryLinesField from './EntryLinesField.vue'
import EntryPersonFlag from './EntryPersonFlag.vue'
import EntrySplitFields from './EntrySplitFields.vue'
import { useEntryErrors } from './useEntryErrors'
import { comparedEntryForm, entryFormFromBooks, useEntryFields } from './useEntryFields'
import type { EntryForm } from './useEntryFields'
import { usePartFiling } from './usePartFiling'
import { useTypedEntry } from './useTypedEntry'
import LabelsAndEventFields from './LabelsAndEventFields.vue'
import { rememberLastAccount, startingAccount } from '../infrastructure/lastAccount'
import { words } from './words'
import { newTransfer } from '../domain/transfer'
import TransferToFields from './TransferToFields.vue'
import { useTransferTyping } from './useTransferTyping'
import { useEntrySides } from './useEntrySides'
import { removeEntry, removeSplitOf, writeDraftOver, writeEntry, writeLinkedEntry, writeTransfer } from '../application/entryWrites'
import PaidByField from './PaidByField.vue'
import { PAID_BY_FIELD, usePaidForYou } from './usePaidForYou'
import { words as feeWords } from '../application/words'
import type { ShownTarget } from '../../links/application/linkTargets'
import type { LinkStep } from '../../links/application/linkWithRecord'
import type { LinkTarget } from '../../links/domain/linkTarget'
import { addInAppWords } from '../../links/presentation/addInApp'
import type { AddInApp } from '../../links/presentation/addInApp'
import AddInAppForm from '../../links/presentation/AddInAppForm.vue'
import EntryLinkField from '../../links/presentation/EntryLinkField.vue'
import { words as linkWords } from '../../links/application/words'
import { entryLink, entryNamed, SPENDING_ENTRY_NEW_ROUTE, SPENDING_TRANSACTIONS_ROUTE, transactionsLink } from '../../overview/presentation/spendingLinks'
import CountsUnderField from '../../payees/presentation/CountsUnderField.vue'
import PayeeField from '../../payees/presentation/PayeeField.vue'
import { usePayeeMemory } from '../../payees/presentation/usePayeeMemory'
import { words as payeeWords } from '../../payees/presentation/words'
import { lineRefilesOf } from '../../receipts/domain/receiptLines'
import { words as screenWords } from '../../screenWords'
import { shortcutOffer } from '../../shortcuts/presentation/shortcutOffer'
import { useSpendingBooks } from '../../workbook/application/spendingStore'
import { transferCategoryOf } from '../../workbook/domain/category'
import { SOMEONE_ELSE_PAID, accountChoiceOf } from '../../workbook/domain/transaction'
import type { Transaction } from '../../workbook/domain/transaction'
import { isSplit, itemizedRow, rowItemsOf } from '../../workbook/domain/rowItems'
import { words as spendingWords } from '../../words'
import { today } from '../../../../shared/calendar/civilDate'
import { monthOf } from '../../../../shared/calendar/monthKey'
import { assistKeyKept } from '../../../../shared/ai/presentation/aiProvider'
import type { UnitOfWork } from '../../../../shared/storage/application/repository'
import { newRecordId } from '../../../../shared/storage/domain/recordId'
import { useRecordWrites } from '../../../../shared/storage/presentation/useRecordWrites'
import { language } from '../../../../shared/text/language'
import ChoiceButtons from '../../../../shared/ui/ChoiceButtons.vue'
import DayField from '../../../../shared/ui/DayField.vue'
import EditPage from '../../../../shared/ui/EditPage.vue'
import FormGrid from '../../../../shared/ui/FormGrid.vue'
import { addsForField, holdPage, takeHeldPage } from '../../../../shared/ui/heldPage'
import MoneyInput from '../../../../shared/ui/MoneyInput.vue'
import OptionalSelect from '../../../../shared/ui/OptionalSelect.vue'
import { useEditPageForm } from '../../../../shared/ui/useEditPageForm'
import { words as uiWords } from '../../../../shared/ui/words'
import { EURO } from '../../../../shared/money/currencyCode'
import { entryCurrency } from '../../rates/domain/euroRows'
import { useTried } from '../../../../shared/ui/useTried'

/**
 * Adds an entry, or edits the one `?entry=` names, either leg of a transfer: money out of an account, money into one, or a move
 * between two of your accounts, typed as a positive amount, with its parts, its links to other apps, its receipt and Delete.
 * Save writes the entry with the parts it is split into and, for a new entry, the record it is linked to in one write with one Undo.
 * New loan beside Paid by opens Loans' page for a new informal loan, which comes back to the entry as typed with the loan picked.
 */
const store = useSpendingBooks()
const { state } = store
const writes = useRecordWrites(store)
const route = useRoute()
const router = useRouter()
const page = useTemplateRef('page')

const adding = computed(() => route.path === SPENDING_ENTRY_NEW_ROUTE)

const {
  record: entry,
  form,
  opened,
  leaving,
  changed,
  pageState,
} = useEditPageForm({
  books: state,
  address: [adding, () => route.query.entry],
  adding: () => adding.value,
  named: () => (adding.value || state.workbook === null ? null : entryNamed(state.workbook.transactions, route.query.entry)),
  fill: (shown) => entryFormFromBooks(state.workbook!, state.records!, shown),
  compared: comparedEntryForm,
  kept: () => takeHeldPage<EntryForm>(route.fullPath),
})
const entryName = computed(() => (entry.value === null || entry.value.payee.trim() === '' ? screenWords.entry : entry.value.payee))
const back = computed(() => (entry.value === null ? { to: SPENDING_TRANSACTIONS_ROUTE, label: words.page.allEntries } : { to: entryLink(entry.value), label: entryName.value }))

const accounts = computed(() => state.workbook?.accounts ?? [])
const categories = computed(() => state.workbook?.categories ?? [])
const transferCategory = computed(() => transferCategoryOf(categories.value))

const fields = useEntryFields(form)
const { kind, amount, toAmount, lessArrived, category, account, paidBy, toAccount, date, payee, note, labels, event, countsUnder, partPayees, lineFilings, day, kit } = fields
const { labelling: keepsLabels } = kit
const lineRefiles = computed(() => lineRefilesOf(partFiling.filing.value.categories, entryLines.value, lineFilings.value, partFiling.joining.value))
/** Why Save cannot file a changed receipt line under its category, by the line's id. */
const lineRefusals = computed(() => new Map([...lineRefiles.value.refused].map(([line, refusal]) => [line, words.split.refusals[refusal]])))
const { tried, markTried } = useTried()
/** The id a new entry keeps while it is typed, so a link that names its parts still names them once it is written. */
const draftId = newRecordId()

/** Whether the form holds changes apart from Category not saved yet, which leaving for Loans would lose. */
const edited = computed(() => {
  const apartFromCategory = (held: EntryForm | null) => JSON.stringify(held === null ? null : { ...comparedEntryForm(held), category: '' })
  return form.value !== null && apartFromCategory(form.value) !== apartFromCategory(opened.value)
})

/** The entry's items: the one that holds all of its money, or what a receipt or you split it into. */
const entryLines = computed(() => (entry.value === null ? [] : rowItemsOf({ items: state.workbook?.items ?? [] })(entry.value)))
const split = computed(() => isSplit(entryLines.value))
const paid = usePaidForYou({
  entry: () => entry.value,
  lines: () => entryLines.value,
  kind: () => kind.value,
  account: () => account.value,
  picked: paidBy,
  draft: () => typedDraft.value,
  place: () => linkPlace.value,
})
const { paying, wasPaid } = paid
const { accountOf, legs, rowOnFrom, rowOnTo, fromAccountFixed, toAccountFixed, fromBooked, toBooked, amountChange, sourceNote, choosable, accountItems, fromItems, kindOptions } = useEntrySides({
  entry: () => entry.value,
  transfer: () => kind.value === 'transfer',
  lines: () => entryLines.value,
  day: () => day.value,
  // A split entry keeps its parts' amounts, which as money someone else paid for you must already be euros.
  someoneElsePaid: () => paid.offered.value && (!split.value || shownCurrency.value === EURO),
})
const splitAccountNoteId = useId()
const receiptNoteId = useId()
/** A statement fixes the account, and a split keeps it unless the entry may still become money someone else paid for you. */
const accountLocked = computed(() => fromAccountFixed.value || (split.value && fromItems.value.length < 2))
/** A hand split says why its account cannot change. A receipt's lines say it themselves, and Remove the receipt takes them off. */
const accountKeptBySplit = computed(() => split.value && receipt.value === null && !fromAccountFixed.value && accountLocked.value)
/** Whether the account can be picked while an open account is left off the list because the bank fills it. */
const bankAccountsHidden = computed(() => !fromAccountFixed.value && !split.value && accounts.value.some((candidate) => !candidate.closed && !choosable.value.includes(candidate)))
/** The shared costs the pickers offer beside the categories, and what a pick files a part under. */
const partFiling = usePartFiling(() => entryLines.value.map((line) => line.sharedCost))
/** The one item of an entry not split, whose category and note the form edits. */
const wholeItem = computed(() => (split.value ? null : (entryLines.value[0] ?? null)))
const receipt = computed(() => (state.workbook?.receipts ?? []).find((held) => held.transaction === entry.value?.id) ?? null)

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
/** The currency of the entry's money, which its link compares with Loans' plan in. What someone else paid for you is in euros. */
const shownCurrency = computed(() => (entry.value === null ? (from.value?.currency ?? EURO) : entryCurrency(entry.value, new Map(accounts.value.map((held) => [held.id, held])))))
/** The currency of the amount as typed. */
const typedCurrency = computed(() => (paying.value ? EURO : (from.value?.currency ?? '')))
const firstAccount = (): string => startingAccount(accounts.value, entry.value?.date ?? today())?.id ?? ''

/**
 * A row stays on its own side as its kind changes: money in stays the To side of a transfer, and any row goes back to its account
 * as a plain entry, or as money out to Someone else paid when it was that. Only money out can be paid for you, so any other kind
 * starts on an account.
 */
watch(kind, (picked) => {
  if (memory.filled.value) memory.fill(payee.value, picked)
  if (picked !== 'out' && paying.value) account.value = firstAccount()
  const shown = entry.value
  if (shown === null || (picked === 'transfer' && legs.value !== null)) return
  if (picked !== 'transfer') {
    if (picked === 'out' || shown.account !== null) account.value = accountChoiceOf(shown)
  } else if (shown.amount > 0) {
    toAccount.value = shown.account ?? ''
    account.value = choosable.value.find((candidate) => candidate.id !== shown.account)?.id ?? ''
    toAmount.value = amount.value
  }
})

const { twoCurrencies, feeOn, draft, fee, arrivedError } = useTransferTyping({ kind, from, to, rowOnFrom, rowOnTo, sent: amount, arrived: toAmount, lessArrived, day })

const { signedAmount, splitTyping, beginSplit, typedDraft } = useTypedEntry({
  fields,
  entry: () => entry.value,
  lines: () => entryLines.value,
  split: () => split.value,
  wholeItem: () => wholeItem.value,
  account: () => (paying.value ? SOMEONE_ELSE_PAID : (from.value?.id ?? null)),
  follows: () => amountChange.value === 'parts',
  partFiling,
  lineRefiles: () => lineRefiles.value,
  draftId,
})
const { splitting, parts: splitParts, payees: splitPayees, payeesOpen: splitPayeesOpen, closePayees: closeSplitPayees, end: keepWhole } = splitTyping
/** The entry the link field links: the saved one, or the new one as typed. */
const linkedEntry = computed(() => (entry.value === null ? (typedDraft.value?.entry ?? null) : { row: entry.value, items: entryLines.value }))
const linkPlace = computed(() => ({ currency: shownCurrency.value, categories: categories.value, language, notes: linkWords.notes }))

/** Labels go on the parts of a file moved to items, and not on a transfer here, whose legs are labelled by selecting them on Entries. */
const labelling = computed(() => keepsLabels.value && kind.value !== 'transfer')
/** Whether the fields file the entry as one item: not split, and not being split. */
const whole = computed(() => !split.value && !splitting.value)
/** Note takes a row of its own when the fields above it fill their rows, as on a transfer with neither an arrived amount nor the fee switch. Money in or out has Category, which leaves Date for Note to sit beside. */
const noteTakesRow = computed(() => kind.value === 'transfer' && !twoCurrencies.value && (feeOn.value === null || lessArrived.value))

const { errors, valid } = useEntryErrors({
  kind: () => kind.value,
  amount: () => amount.value,
  arrivedError: () => arrivedError.value,
  category: () => category.value,
  pickable: () => pickable.value,
  partFiling,
  wholeItem: () => wholeItem.value,
  whole: () => whole.value,
  from: () => from.value,
  to: () => to.value,
  paying: () => paying.value,
  paidBy: () => paid.error.value,
  day: () => day.value,
  splitting: () => splitting.value,
  splitTyping,
  lineRefusals: () => lineRefusals.value,
})

/** Writes, holding the entry and the fields as they are until the page leaves, and leaves once the write lands. */
async function writeAndLeave(write: () => Promise<boolean>, leave: () => void): Promise<void> {
  leaving.value = true
  if (await write()) leave()
  else leaving.value = false
}

async function save(): Promise<void> {
  markTried()
  const shown = entry.value
  if (valid.value && (paying.value || wasPaid.value)) {
    const write = () => void writeAndLeave(paid.save, () => page.value?.leave(shown === null ? SPENDING_TRANSACTIONS_ROUTE : entryLink(shown)))
    if (paid.takesOff.value) page.value?.askFirst(paid.onAccountQuestion.value, write)
    else write()
    return
  }
  const fromAccount = from.value
  const on = day.value
  const signed = signedAmount.value
  if (!valid.value || fromAccount === null || on === null || signed === null) return
  const work = kind.value === 'transfer' ? transferWrite() : shown === null ? addWrite() : changeWrite(shown)
  if (work === null) return
  const filed = shown === null && kind.value !== 'transfer' && !splitting.value && linkPick.value === null ? categories.value.find((candidate) => candidate.id === category.value) : undefined
  const offered = filed === undefined ? null : { account: fromAccount.id, payee: payee.value, amount: signed, category: filed.id, note: note.value, labels: labels.value }
  const follow = offered === null ? {} : shortcutOffer(state.workbook, () => state.records, writes, offered, on)
  await writeAndLeave(
    () => writes.write(shown === null ? words.edit.added : words.edit.saved, work, { failedTitle: shown === null ? spendingWords.form.notAdded : spendingWords.form.notSaved, ...follow }),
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
    else writeLinkedEntry(unit, records, null, typed.entry, target, linkPlace.value)
  }
}

/** The new entry added as typed and linked to the record just added in another app, in the Spending write that Undo takes back with that record. */
const addLinked: LinkStep<LinkTarget> = (unit, records, _row, target, place) => {
  const typed = typedDraft.value
  if (typed === null) throw new Error('The entry no longer reads as typed.')
  typed.prepare(unit)
  writeLinkedEntry(unit, records, null, typed.entry, target, place)
}

/** The saved entry changed in place as typed, in the parts you split it into, or whole, which drops the other leg of what was a transfer. */
function changeWrite(shown: Transaction): ((unit: UnitOfWork) => void) | null {
  const typed = typedDraft.value
  const records = state.records
  if (typed === null || records === null) return null
  const other = legs.value?.find((leg) => leg.id !== shown.id) ?? null
  return (unit) => writeDraftOver(unit, records, { row: shown, items: entryLines.value }, typed, other)
}

/** Both legs in one write: added, changed in place, or a plain entry turned into the money-out leg with the other leg beside it. */
function transferWrite(): ((unit: UnitOfWork) => void) | null {
  const fixed = transferCategory.value
  const typed = draft.value
  const on = day.value
  if (typed === null || fixed === null || on === null) return null
  const transfer = newTransfer(typed, { date: on, note: note.value, category: fixed.id }, categories.value, feeWords.transferFee)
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

/**
 * Takes off the parts you split the entry into, or the receipt and its lines, so the entry goes back to one part under the
 * category most of its money was in, and leaves the page. What is typed on the page is lost, so it asks first when there is any.
 */
function removeSplit(action: string, title: string, key: 'remove-split' | 'remove-receipt'): void {
  const shown = entry.value
  const records = state.records
  if (shown === null || records === null) return
  page.value?.askBeforeDropping(action, () => {
    void writeAndLeave(
      () => writes.write(title, (unit) => removeSplitOf(unit, records, shown), { key, failedTitle: spendingWords.form.notSaved }),
      () => page.value?.leave(entryLink(shown)),
    )
  })
}

/** Where the page goes once a link written on it lands, as the link's own toast offers its Undo: the entry's page, or Entries once a new entry is added with it. */
function leaveLinked(): void {
  page.value?.leave(entry.value === null ? SPENDING_TRANSACTIONS_ROUTE : entryLink(entry.value))
}

/** Adds the record in Loans or Company and links the entry to it, holding the entry while the books read the write again. */
async function saveInApp(): Promise<void> {
  const form = addInAppForm.value
  if (form !== null) await writeAndLeave(() => form.save(), leaveLinked)
}

async function remove(): Promise<void> {
  const shown = entry.value
  const records = state.records
  if (shown === null || records === null) return
  const leaveDeleted = () => page.value?.leaveTo(transactionsLink(monthOf(shown.date)))
  if (wasPaid.value) page.value?.askFirst(paid.deleteQuestion.value, () => void writeAndLeave(paid.remove, leaveDeleted))
  else await writeAndLeave(() => writes.write(words.edit.deleted, (unit) => removeEntry(unit, records, shown), { key: 'delete', failedTitle: spendingWords.form.notDeleted }), leaveDeleted)
}

/** New loan beside Paid by opens Loans' page for a loan that its Save picks into Paid by, so the page waits as typed and asks nothing. */
function keepsTyped(to: RouteLocationNormalized): boolean {
  const newLoan = paid.newLoan.value
  return newLoan !== null && addsForField(to, [router.resolve(newLoan).path], [PAID_BY_FIELD])
}

onBeforeRouteLeave((to) => {
  if (!keepsTyped(to) || form.value === null || opened.value === null) return
  holdPage({ page: route.fullPath, label: words.page.backToEntry, form: form.value, opened: opened.value, fields: [PAID_BY_FIELD], picked: (held, _field, loan) => ({ ...held, paidBy: loan }) })
})

// Each fill starts these over: an add in Loans or Company, the record picked to link, what the payee's memory filled, the labels typed and the parts' open payee pickers.
watch(opened, () => {
  addingInApp.value = null
  linkPick.value = null
  memory.start()
  kit.forget()
  closeSplitPayees()
})
</script>

<template>
  <EditPage
    ref="page"
    :back="back"
    :state="pageState"
    :title="addingInAppWords?.open ?? (adding ? words.edit.addTitle : words.edit.editTitle)"
    :description="addingInAppWords?.help ?? (adding ? words.edit.description : entryName)"
    :missing="{ title: screenWords.entry, line: words.page.missing, description: words.page.missingHelp, icon: 'i-lucide-search-x' }"
    form-id="spending-entry"
    :changed="changed"
    :adding="adding"
    :keeps-typed="keepsTyped"
    :other-save="
      addingInAppWords !== null
        ? { label: addingInAppWords.save, icon: 'i-lucide-link', color: 'primary' }
        : paid.addsInLoans.value
          ? { label: words.paidForYou.addAndLink, icon: 'i-lucide-link', color: 'primary' }
          : null
    "
    :loading="addingInApp !== null ? addingInAppSaving : writes.saving('save') || (leaving && (paying || wasPaid))"
    :disabled="addingInApp !== null ? addingInAppSaving || writes.refused.value : writes.busy.value || writes.refused.value || leaving"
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
      :currency="shownCurrency"
      :adding="addingInApp"
      :categories="categories"
      :link="entry === null ? addLinked : undefined"
    />
    <FormGrid v-else data-testid="spending-entry-fields">
      <UFormField v-if="whole" :label="words.edit.kind" class="sm:col-span-2">
        <ChoiceButtons v-model="kind" :options="kindOptions" :label="words.edit.kind" data-testid="spending-entry-kind" />
      </UFormField>
      <p v-if="sourceNote !== ''" class="type-aside sm:col-span-2" data-testid="spending-entry-source-note">{{ sourceNote }}</p>
      <UFormField :label="spendingWords.form.amountIn(typedCurrency)" :help="amountChange === 'parts' ? words.edit.partsAddUp : ''" :error="(tried && errors.amount) || false">
        <MoneyInput v-model="amount" :placeholder="spendingWords.form.amountPlaceholder" :disabled="amountChange !== 'whole'" class="w-full" data-testid="spending-entry-amount" />
      </UFormField>
      <UFormField
        :label="kind === 'transfer' ? words.edit.fromAccount : words.edit.account"
        :help="bankAccountsHidden ? words.edit.bankAccountsHidden : ''"
        :error="(tried && errors.account) || false"
      >
        <USelect
          v-model="account"
          :items="fromItems"
          :disabled="accountLocked"
          :aria-describedby="accountKeptBySplit ? splitAccountNoteId : split && receipt !== null ? receiptNoteId : undefined"
          class="w-full"
          data-testid="spending-entry-account"
        />
        <p v-if="accountKeptBySplit" :id="splitAccountNoteId" class="mt-1 type-caption" data-testid="spending-entry-account-split">{{ words.edit.splitKeepsAccount }}</p>
      </UFormField>
      <PaidByField
        v-if="paying"
        v-model="paid.loanKey.value"
        :loans="paid.loans.value"
        :loans-open="paid.loansOpen.value"
        :new-loan="paid.newLoan.value"
        :paid-by="paid.paidBy.value"
        :error="(tried && errors.paidBy) || false"
      />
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
        <UFormField :label="words.edit.payee">
          <PayeeField v-model="payee" @update:model-value="memory.fill($event, kind)" />
        </UFormField>
        <UFormField
          v-if="whole"
          :label="words.edit.category"
          :help="memory.filled.value ? payeeWords.filledFromPayee : ''"
          :error="(tried && errors.category) || false"
          :ui="{ container: 'flex flex-col' }"
        >
          <OptionalSelect
            v-model="category"
            :items="categoryItems"
            :none="words.edit.noCategory"
            :search="words.edit.findCategory"
            :clearable="wholeItem?.link == null"
            class="w-full"
            data-testid="spending-entry-category"
            @update:model-value="memory.pickedByHand"
          />
          <CountsUnderField v-model="countsUnder" :entry-payee="payee" :name="words.edit.countsUnder" class="order-last mt-1" />
        </UFormField>
      </template>
      <UFormField :label="words.edit.date" :error="(tried && errors.date) || false">
        <DayField v-model="date" :disabled="fromBooked || toBooked" class="w-full" data-testid="spending-entry-date" />
      </UFormField>
      <UFormField v-if="whole" :label="spendingWords.form.note" :class="{ 'sm:col-span-2': noteTakesRow }">
        <UInput v-model="note" class="w-full" data-testid="spending-entry-note" />
      </UFormField>
      <LabelsAndEventFields v-if="labelling && whole" v-model:labels="labels" v-model:event="event" :kit="kit" :part="null" :filed-under="category" testid="spending-entry" />
      <EntryLinkField
        v-if="linkedEntry !== null && !paying && !wasPaid"
        v-model:category="category"
        v-model:target="linkPick"
        :entry="linkedEntry.row"
        :lines="linkedEntry.items"
        :currency="shownCurrency"
        :receipt="receipt !== null"
        :categories="categories"
        :linkable="legs === null && kind !== 'transfer'"
        :edited="edited"
        :adding="entry === null"
        @write="(write: () => Promise<boolean>) => writeAndLeave(write, leaveLinked)"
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
          <UButton :label="words.split.keepWhole" icon="i-lucide-undo-2" color="neutral" variant="outline" data-testid="spending-entry-keep-whole" @click="keepWhole" />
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
        :account-kept="accountLocked && !paying && !wasPaid"
        :note-id="receiptNoteId"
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
          @click="removeSplit(words.split.remove, words.split.removed, 'remove-split')"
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
        :label="words.edit.delete"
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
