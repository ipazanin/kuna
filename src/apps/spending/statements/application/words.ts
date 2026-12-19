import { language } from '../../../../shared/text/language'
import type { Translation } from '../../../../shared/text/translation'

// Croatian addresses the reader as vi, written lowercase inside a sentence. A statement is izvod, an export izvoz and a row stavka. A column's name stays as the file writes it.

export const en = {
  feeOn: (description: string) => `Fee on ${description}`,
  doesNotTie: (opening: string, rows: string, reached: string, closing: string, gap: string) =>
    `The statement does not add up: the opening balance ${opening} and its rows ${rows} reach ${reached}, but the printed closing balance is ${closing}, ${gap} apart.`,
  /** The choice that applies a changed rule to the rows that come later and leaves the rows already in the book. */
  onlyNewRows: 'Only new rows',
}

export const hr: Translation<typeof en> = {
  feeOn: (description) => `Naknada za ${description}`,
  doesNotTie: (opening, rows, reached, closing, gap) =>
    `Izvod se ne slaže: početno stanje ${opening} i njegovi retci ${rows} daju ${reached}, a ispisano završno stanje je ${closing}, razlika ${gap}.`,
  onlyNewRows: 'Samo nove stavke',
}

export const words = language === 'hr' ? hr : en
