import type { CivilDate } from '../../../../shared/calendar/civilDate'
import { DECIMAL_ONE, DECIMAL_ZERO } from '../../../../shared/money/decimal'
import type { Decimal } from '../../../../shared/money/decimal'
import type { RecordId } from '../../../../shared/storage/domain/recordId'

/** Units of a new instrument received for holding the parent, with the fraction of the parent's cost that moves to them. */
export interface SpinOff {
  readonly id: RecordId
  /** The parent. */
  readonly instrument: RecordId
  readonly received: RecordId
  readonly date: CivilDate
  readonly quantity: Decimal
  readonly costShare: Decimal
  /** The keys of the imported rows it came from, one for each source such as the workbook or a report, so importing them again adds nothing. None for a record typed in. */
  readonly importKeys: readonly string[]
  readonly note: string
}

/** Whether a fraction can be the part of a parent's cost that moves to a spin-off's units: from none of it to all of it. */
export function isCostShare(share: Decimal): boolean {
  return share >= DECIMAL_ZERO && share <= DECIMAL_ONE
}
