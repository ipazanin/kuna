import type { WorkbookRows } from '../domain/importDryRun'
import type { UnitOfWork } from '../../../../shared/storage/application/repository'

/** A report already read, such as one from mail, in place of a file to pick. */
export interface ReportReview {
  readonly words: { readonly title: string; readonly description: string; readonly accept: string; readonly accepted: string; readonly notAccepted: string }
  readonly fileName: string
  readonly reading: WorkbookRows
  /** Keeps the keys of the rows the person left out for good, none or some, in the same write as Accept. */
  writeLeftOut(unit: UnitOfWork, keys: readonly string[]): void
}
