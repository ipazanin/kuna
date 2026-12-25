import { NUMBER, TEXT, TEXT_OR_NULL, found, inputOf } from '../../../../shared/app/operationInput'
import { setLimit } from '../../budgets/application/budgetWrites'
import { dueProblem } from '../../workbook/domain/budget'
import type { SpendingBook, SpendingRecords } from '../../workbook/domain/readSpendingBook'
import { CATEGORY_RECORDS } from '../../workbook/domain/spendingKinds'
import type { AssistantOperation, PlacedFigure } from '../../../../shared/app/assistantOperations'
import { StepRefused, refuseOtherCurrency } from '../../../../shared/app/proposedWrites'
import { parseMonthKey } from '../../../../shared/calendar/monthKey'
import { EURO } from '../../../../shared/money/currencyCode'
import { moneyFromAmount } from '../../../../shared/money/money'
import type { UnitOfWork } from '../../../../shared/storage/application/repository'
import { words } from '../words'

/** What Limits does: set a category's limit or yearly cost from a month on. */
export const LIMIT_OPERATIONS: readonly AssistantOperation[] = [
  {
    name: 'set-limit',
    about:
      'A monthly limit in euros on a spending category from a month on. With due, the month it falls due, a yearly cost of amount, set aside month by month and due every 12 months. Zero ends it.',
    input: inputOf({ category: TEXT, from: TEXT, amount: NUMBER, due: TEXT_OR_NULL }),
    refs: { category: CATEGORY_RECORDS.name },
    amounts: ['amount'],
    creates: null,
    alone: false,
    example: { category: 'category', from: '2026-11', amount: 150, due: null },
  },
]

const LIMIT_OPERATION_NAMES: ReadonlySet<string> = new Set(LIMIT_OPERATIONS.map((operation) => operation.name))

/** Whether the step is one of the limit operations. */
export function isLimitStep(operation: string): boolean {
  return LIMIT_OPERATION_NAMES.has(operation)
}

/** Writes a limit step through the write Limits uses. */
export function writeLimitStep(
  unit: UnitOfWork,
  book: SpendingBook,
  records: SpendingRecords,
  field: Readonly<Record<string, never>>,
  figures: readonly PlacedFigure[],
  idOf: (value: unknown) => string,
): void {
  const from = parseMonthKey(field['from'])
  const due = field['due'] === null ? null : parseMonthKey(field['due'])
  if (from === null || (field['due'] !== null && due === null)) throw new StepRefused(words.refusals.limits.month)
  refuseOtherCurrency(figures, EURO, 'amount')
  const amount = moneyFromAmount(field['amount'])
  const problem = dueProblem({ from, amount, ...(due === null ? {} : { due }) })
  if (problem !== null) throw new StepRefused(words.refusals.limits.due[problem])
  setLimit(unit, records, found(book.categories, idOf(field['category'])).id, from, amount, due)
}
