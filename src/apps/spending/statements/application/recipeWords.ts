import type { StatementKind } from '../domain/recipeStatement'
import type { StatementRecipeField } from '../domain/statementRecipeDraft'
import { language } from '../../../../shared/text/language'
import type { Translation } from '../../../../shared/text/translation'

// Croatian addresses the reader as vi, written lowercase inside a sentence. A recipe is recept, a column stupac and a row redak.

export const en = {
  fields: { started: 'Day', amount: 'Amount', debit: 'Money out', credit: 'Money in', description: 'Payee', fee: 'Fee', currency: 'Row currency' } satisfies Record<StatementRecipeField, string>,
  kinds: {
    payment: 'Booked rows',
    pending: 'Rows the bank has not booked',
    exchange: 'Exchanges',
    'cash-withdrawal': 'Cash taken out',
    'other-product': 'Rows of another product, counted',
    'not-completed': 'Declined or reverted rows, counted',
  } satisfies Record<StatementKind, string>,
}

export const hr: Translation<typeof en> = {
  fields: { started: 'Dan', amount: 'Iznos', debit: 'Isplata', credit: 'Uplata', description: 'Primatelj', fee: 'Naknada', currency: 'Valuta retka' },
  kinds: {
    payment: 'Knjiženi retci',
    pending: 'Retci koje banka još nije knjižila',
    exchange: 'Mjenjačnice',
    'cash-withdrawal': 'Podignuta gotovina',
    'other-product': 'Retci drugog proizvoda, prebrojeni',
    'not-completed': 'Odbijeni ili stornirani retci, prebrojeni',
  },
}

export const words = language === 'hr' ? hr : en
