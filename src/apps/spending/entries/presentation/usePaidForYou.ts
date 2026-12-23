import { computed } from 'vue'
import type { Ref } from 'vue'
import { useToast } from '@nuxt/ui/composables/useToast'

import type { EntryKind } from './useEntryFields'
import { words } from './words'
import type { EntryDraft } from '../application/entryWrites'
import { addPaidForYou, changePaidForYou, deletePaidForYou, paidForYouInstead, paidFromAccount } from '../application/paidForYouWrites'
import type { PaidBy } from '../application/paidForYouWrites'
import { loanApps, newInformalLoanPage } from '../../links/application/loanRecords'
import type { LinkPlace } from '../../links/domain/linkFiling'
import { linkStateOf, paidForYouKind, targetsIn } from '../../links/domain/linkTarget'
import { toastAddedAndLinked, toastBothWritten } from '../../links/presentation/addedAndLinkedToasts'
import { useSpendingBooks } from '../../workbook/application/spendingStore'
import { mayBecomePaidForYou } from '../../workbook/domain/paidForYou'
import { linkOfItems } from '../../workbook/domain/rowItems'
import { rowLinkText } from '../../workbook/domain/rowLink'
import { SOMEONE_ELSE_PAID, paidForYou } from '../../workbook/domain/transaction'
import type { Transaction } from '../../workbook/domain/transaction'
import type { TransactionItem } from '../../workbook/domain/transactionItem'
import { words as spendingWords } from '../../words'
import type { PageQuestion } from '../../../../shared/ui/EditPage.vue'
import { words as uiWords } from '../../../../shared/ui/words'

/** The entry page's field that a loan added in Loans from Paid by is picked into. */
export const PAID_BY_FIELD = 'paidBy'

/** The entry an edit page types, as the page holds it. */
export interface PaidForYouOnPage {
  /** The entry on file, or null while one is added. */
  readonly entry: () => Transaction | null
  /** The entry's items as the file holds them. */
  readonly lines: () => readonly TransactionItem[]
  readonly kind: () => EntryKind
  /** The account picked, an account's id or `SOMEONE_ELSE_PAID`. */
  readonly account: () => string
  /** The loan picked in Paid by, by its bare UUID, blank while Paid by shows the saved movement's loan. */
  readonly picked: Ref<string>
  /** The entry as typed, or null while a field does not read. */
  readonly draft: () => EntryDraft | null
  readonly place: () => LinkPlace
}

/**
 * Money someone else paid for you on an entry's edit page: whether the Account select offers Someone else paid, the informal
 * loans Paid by picks from, the movement the saved entry goes with, the questions before a write that deletes that movement, and
 * the writes to Loans and Spending that add, change, take off or delete it with the entry, each with one Undo.
 */
export function usePaidForYou(page: PaidForYouOnPage) {
  const store = useSpendingBooks()
  const toast = useToast()
  const apps = computed(() => loanApps())
  /** Whether a loans app has its file open, so its informal loans can be picked. */
  const loansOpen = computed(() => apps.value.some(({ targets }) => Array.isArray(targets)))
  const loans = computed((): readonly PaidBy[] =>
    apps.value.flatMap(({ targets }) => (targets === null || typeof targets === 'string' ? [] : targets.filter((target): target is PaidBy => target.kind === 'informal-loan'))),
  )
  const newLoan = computed(() => newInformalLoanPage(PAID_BY_FIELD))

  const wasPaid = computed(() => {
    const shown = page.entry()
    return shown !== null && paidForYou(shown)
  })
  const paying = computed(() => page.account() === SOMEONE_ELSE_PAID)

  /** The movement the saved entry's parts link to, as Loans shows it, or null while Loans does not show it. */
  const movement = computed(() => {
    const link = wasPaid.value ? linkOfItems(page.lines()) : null
    if (link === null) return null
    const read = linkStateOf(link, targetsIn(apps.value, link.app))
    return read.state === 'there' && read.target.kind === 'movement' ? read.target : null
  })

  const savedLoanKey = computed(() => (movement.value === null ? '' : rowLinkText(movement.value.loan)))
  /** The picked loan's link as text, which Paid by's select picks by. Picking the saved movement's loan again leaves `picked` blank, so it counts as no change. */
  const loanKey = computed<string>({
    get: () => {
      const picked = page.picked.value
      if (picked === '') return savedLoanKey.value
      const loan = loans.value.find((candidate) => candidate.link.key === picked)
      return loan === undefined ? '' : rowLinkText(loan.link)
    },
    set: (key) => {
      page.picked.value = key === savedLoanKey.value ? '' : (loans.value.find((loan) => rowLinkText(loan.link) === key)?.link.key ?? '')
    },
  })
  const paidBy = computed(() => loans.value.find((loan) => rowLinkText(loan.link) === loanKey.value) ?? null)

  /** Someone else paid is offered for money out: always on an entry it already is, and on another only while Loans is open and the entry may become one. */
  const offered = computed(() => {
    if (page.kind() !== 'out') return false
    const shown = page.entry()
    return wasPaid.value || (loansOpen.value && (shown === null || mayBecomePaidForYou(shown, page.lines())))
  })

  /** Why Paid by does not read, or null. A saved entry also needs its movement shown, which Save changes. */
  const error = computed(() => {
    if (!paying.value) return null
    if (!loansOpen.value || (wasPaid.value && movement.value === null)) return words.paidForYou.loansClosed
    return paidBy.value === null ? words.paidForYou.pickLoan : null
  })

  /** Whether Save adds the movement in Loans, which its button says. */
  const addsInLoans = computed(() => paying.value && !wasPaid.value)
  /** Whether Save takes the entry off what someone else paid and deletes its movement, which it asks first. */
  const takesOff = computed(() => wasPaid.value && !paying.value)

  const movementWords = computed(() => (movement.value === null ? words.paidForYou.someMovement : words.paidForYou.movement[paidForYouKind(movement.value.direction)](movement.value.counterparty)))
  const onAccountQuestion = computed((): PageQuestion => ({
    title: words.paidForYou.onAccount.title,
    description: words.paidForYou.onAccount.alsoDeletes(movementWords.value),
    keep: uiWords.editPage.keepEditing,
    label: words.paidForYou.onAccount.save,
  }))
  const deleteQuestion = computed((): PageQuestion => ({
    title: words.paidForYou.delete.title,
    description: words.paidForYou.delete.alsoDeletes(movementWords.value),
    keep: uiWords.editPage.cancel,
    label: words.edit.delete,
    deletes: true,
  }))

  /** Writes what is typed to Loans and Spending as the entry's way of paying asks, and says what it came to. Gives whether anything was written. */
  async function save(): Promise<boolean> {
    const typed = page.draft()
    const shown = page.entry()
    if (typed === null) return false
    const before = shown === null ? null : { row: shown, items: page.lines() }
    const inLoans = words.paidForYou.inLoans
    if (!paying.value) {
      if (before === null) return false
      const result = await paidFromAccount(store, before, typed, { loans: inLoans.deleted, spending: words.edit.saved })
      return toastBothWritten(toast, result, { ...words.paidForYou.onAccount, notWritten: spendingWords.form.notSaved })
    }
    const by = paidBy.value
    if (by === null) return false
    if (before === null) return toastAddedAndLinked(toast, await addPaidForYou(store, typed, by, page.place(), { loans: inLoans.added, spending: words.edit.added }), words.paidForYou.added)
    if (!wasPaid.value) {
      return toastAddedAndLinked(toast, await paidForYouInstead(store, before, typed, by, page.place(), { loans: inLoans.added, spending: words.edit.saved }), words.paidForYou.added)
    }
    const held = movement.value
    if (held === null) return false
    const result = await changePaidForYou(store, before, typed, held, by, { loans: inLoans.changed, spending: words.edit.saved })
    return toastBothWritten(toast, result, { ...words.paidForYou.changed, notWritten: spendingWords.form.notSaved })
  }

  /** Deletes the saved entry and its movement, Spending first, and says what it came to. Gives whether anything was written. */
  async function remove(): Promise<boolean> {
    const shown = page.entry()
    if (shown === null) return false
    const result = await deletePaidForYou(store, shown, { loans: words.paidForYou.inLoans.deleted, spending: words.edit.deleted })
    return toastBothWritten(toast, result, { ...words.paidForYou.delete, notWritten: spendingWords.form.notDeleted })
  }

  return { loans, loansOpen, newLoan, wasPaid, paying, loanKey, paidBy, offered, error, addsInLoans, takesOff, onAccountQuestion, deleteQuestion, save, remove }
}

export type PaidForYouTyping = ReturnType<typeof usePaidForYou>
