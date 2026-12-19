import { language } from '../../../../shared/text/language'
import type { Translation } from '../../../../shared/text/translation'

// Croatian addresses the reader as vi, written lowercase inside a sentence. A row is stavka.

export const en = {
  /** The choice that applies a changed rule to the rows that come later and leaves the rows already in the book. */
  onlyNewRows: 'Only new rows',
}

export const hr: Translation<typeof en> = {
  onlyNewRows: 'Samo nove stavke',
}

export const words = language === 'hr' ? hr : en
