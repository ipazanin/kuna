import type { LoanDirection } from '../../workbook/domain/informalLoan'
import { language } from '../../../../shared/text/language'
import type { Translation } from '../../../../shared/text/translation'

export const en = {
  movementMissing: 'This movement is not in the Loans file. It may have been deleted.',
  /** Who owes whom on an informal loan, as its edit page and the chat's cards say it. */
  directions: { 'you-owe': 'You owe them', 'owed-to-you': 'They owe you' } satisfies Record<LoanDirection, string>,
}

export const hr: Translation<typeof en> = {
  movementMissing: 'Ove promjene nema u datoteci kredita. Možda je obrisana.',
  directions: { 'you-owe': 'Vi dugujete', 'owed-to-you': 'Vama se duguje' },
}

export const words = language === 'hr' ? hr : en
