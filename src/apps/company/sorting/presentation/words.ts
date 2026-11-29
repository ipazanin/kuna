import { language } from '../../../../shared/text/language'
import type { Translation } from '../../../../shared/text/translation'

// Croatian addresses the reader as vi, written lowercase inside a sentence.

export const en = {
  title: 'Sorting',
  description: 'The categories your ledger rows go in, the labels that group them across categories, and the rules that file your bank rows under both.',
  tabs: { label: 'Parts of sorting', categories: 'Categories', labels: 'Labels', rules: 'Rules' },
}

export const hr: Translation<typeof en> = {
  title: 'Razvrstavanje',
  description: 'Kategorije u koje idu stavke evidencije, oznake koje ih grupiraju preko kategorija i pravila koja po njima razvrstavaju stavke iz banke.',
  tabs: { label: 'Dijelovi razvrstavanja', categories: 'Kategorije', labels: 'Oznake', rules: 'Pravila' },
}

export const words = language === 'hr' ? hr : en
