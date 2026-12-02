import { language } from '../../shared/text/language'
import type { Translation } from '../../shared/text/translation'

// Croatian addresses the reader as vi, written lowercase inside a sentence.

/** The title of each Spending screen, as its menu item and the browser tab name it. */
export const en = {
  overview: 'Overview',
  entries: 'Entries',
  entry: 'Entry',
  limits: 'Limits',
  sorting: 'Sorting',
  label: 'Label',
  category: 'Category',
  newCategory: 'New category',
  editCategory: 'Edit category',
  events: 'Events',
  event: 'Event',
  payees: 'Payees',
  payee: 'Payee',
  analysis: 'Analysis',
  accounts: 'Accounts',
  account: 'Account',
  settings: 'Settings',
}

export const hr: Translation<typeof en> = {
  overview: 'Pregled',
  entries: 'Unosi',
  entry: 'Unos',
  limits: 'Ograničenja',
  sorting: 'Razvrstavanje',
  label: 'Oznaka',
  category: 'Kategorija',
  newCategory: 'Nova kategorija',
  editCategory: 'Uređivanje kategorije',
  events: 'Događaji',
  event: 'Događaj',
  payees: 'Primatelji i platitelji',
  payee: 'Primatelj ili platitelj',
  analysis: 'Analiza',
  accounts: 'Računi',
  account: 'Račun',
  settings: 'Postavke',
}

export const words = language === 'hr' ? hr : en
