import type { RouteLocationRaw } from 'vue-router'
import { NO_RATES } from '../../../../shared/money/rateBook'
import type { RateBook } from '../../../../shared/money/rateBook'

import { yearOf } from '../../../../shared/calendar/civilDate'
import type { CivilDate } from '../../../../shared/calendar/civilDate'
import { monthOf } from '../../../../shared/calendar/monthKey'
import { monthInYear } from '../../../../shared/calendar/monthLabel'
import { formatMoney } from '../../../../shared/money/moneyFormat'
import { listInWords } from '../../../../shared/text/listInWords'
import { plural } from '../../../../shared/text/translation'
import { COMPANY_ACCOUNTS_ROUTE } from '../../accounts/presentation/accountLinks'
import { expectedInvoices } from '../../billingPlan/domain/expectedInvoices'
import { accountsOutOfCash } from '../../cash/domain/balances'
import { words as cashWords } from '../../cash/presentation/words'
import { planMonthLink } from '../../invoicing/presentation/invoicingLinks'
import { amountsOwed } from '../../receivables/domain/ageing'
import { receivablesOf } from '../../receivables/domain/invoiceMatching'
import { shownPack } from '../../packs/packContribution'
import { BOOKS_FILE_LINK } from '../../settings/presentation/settingsTabs'
import { REVIEW_LINK } from '../../transactions/presentation/transactionsLinks'
import { rowsWithoutId } from '../../workbook/domain/ledgerReading'
import { words as booksWords } from '../../workbook/presentation/words'
import { needsReview } from '../../workbook/domain/needsReview'
import { newestBookingOf } from '../../workbook/domain/workbook'
import type { Transaction, Workbook } from '../../workbook/domain/workbook'
import type { Tone } from '../../../../shared/ui/toneText'
import { words } from './words'

/** One job that has something to do, said in a line, with the page and tab that does it. */
export interface WaitingJob {
  /** Names the job, such as `review`. */
  readonly key: string
  readonly text: string
  /** Info for something Kuna offers to do, warning for something due, error for something late. */
  readonly tone: Extract<Tone, 'info' | 'warning' | 'error'>
  readonly link: { readonly label: string; readonly to: RouteLocationRaw }
}

/**
 * What waits for a person across the whole workbook, whatever the filters, seen on the newest
 * booking: rows to review, invoices the billing plan expects by this month that are not made and
 * invoices past their due date, the offer to update books from before items or else ledger rows that have no id yet, the
 * short names more than one account has, then the pack's jobs while its module is on. `bankRows` are the ledger rows as read, since a person reviews the row the bank booked.
 */
export function waitingJobs(workbook: Workbook, bankRows: readonly Transaction[], beforeItems: boolean, rates: RateBook = NO_RATES): WaitingJob[] {
  const asOf = newestBookingOf(workbook.transactions)
  if (asOf === null) {
    return []
  }
  const core = [reviewJob(bankRows), invoiceJob(workbook, asOf), overdueJob(workbook, asOf), beforeItems ? ITEMS_MOVE_JOB : rowIdsJob(bankRows), accountsNamedTwiceJob(workbook)].flatMap((job) =>
    job === null ? [] : [job],
  )
  return [...core, ...shownPack(workbook.settings).waitingJobs(workbook, asOf, rates)]
}

/** The statements the last sync held, or why it could not file them, with the Import tab that shows them. */
export function statementsJob(notFiled: number, problem: string | null): WaitingJob | null {
  if (notFiled === 0 && problem === null) return null
  return {
    key: 'statements',
    text: notFiled > 0 ? plural(words.waiting.notFiled(notFiled), notFiled) : words.waiting.statementsUnfiled,
    tone: 'warning',
    link: { label: words.waiting.links.import, to: { path: '/company/transactions', query: { tab: 'import' } } },
  }
}

function reviewJob(bankRows: readonly Transaction[]): WaitingJob | null {
  const count = bankRows.filter(needsReview).length
  if (count === 0) return null
  return {
    key: 'review',
    text: plural(words.waiting.toReview(count), count),
    tone: 'warning',
    link: { label: words.waiting.links.review, to: REVIEW_LINK },
  }
}

/** The update of books from before items, which also gives every row its id, in the words of the notice it opens. */
const ITEMS_MOVE_JOB: WaitingJob = {
  key: 'items-move',
  text: booksWords.itemsMove.title,
  tone: 'info',
  link: { label: booksWords.itemsMove.action, to: BOOKS_FILE_LINK },
}

function rowIdsJob(bankRows: readonly Transaction[]): WaitingJob | null {
  const count = rowsWithoutId(bankRows).length
  if (count === 0) return null
  return {
    key: 'row-ids',
    text: plural(booksWords.rowIds.title(count), count),
    tone: 'warning',
    link: { label: words.waiting.links.booksFile, to: BOOKS_FILE_LINK },
  }
}

/** The short names more than one account has, which cash on hand leaves out until one is renamed on Accounts. */
function accountsNamedTwiceJob(workbook: Workbook): WaitingJob | null {
  const names = accountsOutOfCash(workbook.problems)
  if (names.length === 0) return null
  return {
    key: 'accounts-named-twice',
    text: plural(cashWords.outOfCash(listInWords(names.map(cashWords.quoted))), names.length),
    tone: 'warning',
    link: { label: words.waiting.links.accounts, to: COMPANY_ACCOUNTS_ROUTE },
  }
}

function invoiceJob(workbook: Workbook, asOf: CivilDate): WaitingJob | null {
  const thisMonth = monthOf(asOf)
  const due = expectedInvoices(workbook.billingPlan, workbook.invoices).filter((expected) => expected.month <= thisMonth)
  const oldest = due[0]
  if (oldest === undefined) return null
  const clientName = (slug: string): string => workbook.clients.find((client) => client.slug === slug)?.name || slug
  const text =
    due.length > 1
      ? plural(words.waiting.invoicesNotMade(due.length, monthInYear(oldest.month, yearOf(asOf))), due.length)
      : oldest.month === thisMonth
        ? words.waiting.thisMonthNotMade(clientName(oldest.client))
        : words.waiting.monthNotMade(monthInYear(oldest.month, yearOf(asOf)), clientName(oldest.client))
  return {
    key: 'invoice',
    text,
    tone: oldest.month < thisMonth ? 'error' : 'warning',
    link: { label: words.waiting.links.invoicing, to: planMonthLink(oldest.month) },
  }
}

function overdueJob(workbook: Workbook, asOf: CivilDate): WaitingJob | null {
  const invoices = receivablesOf(workbook).clients.flatMap((entry) => entry.invoices)
  const { overdue, overdueCount } = amountsOwed(invoices, asOf)
  if (overdueCount === 0) return null
  return {
    key: 'overdue',
    text: plural(words.waiting.overdue(overdueCount, formatMoney(overdue)), overdueCount),
    tone: 'error',
    link: { label: words.waiting.links.invoices, to: '/company/invoicing' },
  }
}
