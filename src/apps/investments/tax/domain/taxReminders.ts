import { foreignIncomeYear } from './foreignIncome'
import { capitalGainsYear } from './taxYear'
import type { RecordNotes } from '../../imports/domain/recordNotes'
import type { RateBook } from '../../../../shared/money/rateBook'
import type { InvestmentBook } from '../../workbook/domain/investmentBook'
import { earliestOf, yearOf } from '../../../../shared/calendar/civilDate'
import type { CivilDate } from '../../../../shared/calendar/civilDate'
import { DECIMAL_ZERO } from '../../../../shared/money/decimal'

/** A tax date coming up: last year's INO-DOH, last year's JOPPD for its sales, or the 30 days of payments with nothing withheld abroad. */
export type TaxReminder = { readonly kind: 'ino-doh' | 'joppd'; readonly due: CivilDate } | { readonly kind: 'payments'; readonly count: number; readonly due: CivilDate }

/**
 * The nearest tax date on the day. Kuna does not know what was filed, so each stays until its day passes. The INO-DOH
 * shows in January only, by the safe day before the weekend move. The JOPPD reads what past buys cost, so it waits for a
 * complete history, and the other two read only the income.
 */
export function taxReminder(book: InvestmentBook, rates: RateBook, importNotes: readonly RecordNotes[], today: CivilDate, historyComplete = true): TaxReminder | null {
  const lastYear = yearOf(today) - 1
  const reminders: TaxReminder[] = []
  const last = foreignIncomeYear(book, rates, importNotes, lastYear)
  if (today.slice(5, 7) === '01' && today <= last.inoDohDue.fileBy && last.filesInoDoh) {
    reminders.push({ kind: 'ino-doh', due: last.inoDohDue.fileBy })
  }
  if (historyComplete) {
    const gains = capitalGainsYear(book, rates, lastYear)
    if (gains.due !== null && today <= gains.due) {
      reminders.push({ kind: 'joppd', due: gains.due })
    }
  }
  const running = [...last.payments, ...foreignIncomeYear(book, rates, importNotes, lastYear + 1).payments].flatMap((entry) =>
    entry.due !== null && entry.payment.gross > DECIMAL_ZERO && entry.payment.date <= today && today <= entry.due ? [entry.due] : [],
  )
  const firstDue = earliestOf(running)
  if (firstDue !== null) {
    reminders.push({ kind: 'payments', count: running.length, due: firstDue })
  }
  return reminders.reduce<TaxReminder | null>((nearest, reminder) => (nearest === null || reminder.due < nearest.due ? reminder : nearest), null)
}
