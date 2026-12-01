import { latestOf } from '../../../../shared/calendar/civilDate'
import { NO_ANSWERS, workbookDryRun } from '../../imports/domain/importDryRun'
import { importableRecords } from '../../imports/domain/importedRecords'
import type { DryRunEntry, WorkbookRows } from '../../imports/domain/importDryRun'
import type { RecordNotes } from '../../imports/domain/recordNotes'
import { holdsReportKey, isAskedKey } from '../../imports/domain/reportKey'
import type { InvestmentBook } from '../../workbook/domain/investmentBook'
import type { RateBook } from '../../../../shared/money/rateBook'

/**
 * What a report's rows hold for the person: the records not in Kuna yet, the records Kuna has that the report now gives
 * other figures for, such as tax withheld a day after its dividend, and the rows its recipe asks about.
 */
export interface ReportNews {
  readonly fresh: number
  readonly changed: number
  readonly asked: number
}

function changedInReport(entry: DryRunEntry): boolean {
  return entry.outcome.kind === 'waiting' && entry.outcome.reason.kind === 'differs-from-kuna'
}

/** Read off the dry run before any answer, at the ECB rates of the prices file, since a foreign record's figures need them to compare. */
export function reportNews(reading: WorkbookRows, book: InvestmentBook, rates: RateBook, notes: RecordNotes): ReportNews {
  const { entries, report } = workbookDryRun(reading, { book, rates, notes, answers: NO_ANSWERS })
  const changed = entries.filter(changedInReport).length
  return { fresh: entries.filter((entry) => entry.outcome.kind !== 'in-kuna').length - changed, changed, asked: report?.asked.length ?? 0 }
}

/** The newest day of a record a report made, in the file, or null while none has. A record booked from a question is not one the report made, so an old row booked does not move it. */
export function newestReportDay(book: InvestmentBook): string | null {
  return latestOf(importableRecords(book).flatMap((imported) => (holdsReportKey(imported.record.importKeys.filter((key) => !isAskedKey(key))) ? [imported.record.date] : [])))
}
