import { language } from '../../shared/text/language'
import type { Translation } from '../../shared/text/translation'

// Croatian addresses the reader as vi, written lowercase inside a sentence.

/** The title of each Spending screen, as its menu item and the browser tab name it. */
export const en = {
  overview: 'Overview',
  entries: 'Entries',
  entry: 'Entry',
  newEntry: 'New entry',
  editEntry: 'Edit entry',
  limits: 'Limits',
  sorting: 'Sorting',
  label: 'Label',
  newLabel: 'New label',
  editLabel: 'Edit label',
  category: 'Category',
  newCategory: 'New category',
  editCategory: 'Edit category',
  events: 'Events',
  event: 'Event',
  newEvent: 'New event',
  editEvent: 'Edit event',
  payees: 'Payees',
  payee: 'Payee',
  editPayee: 'Edit payee',
  analysis: 'Analysis',
  accounts: 'Accounts',
  account: 'Account',
  newAccount: 'New account',
  editAccount: 'Edit account',
  settings: 'Settings',
}

export const hr: Translation<typeof en> = {
  overview: 'Pregled',
  entries: 'Unosi',
  entry: 'Unos',
  newEntry: 'Novi unos',
  editEntry: 'Uređivanje unosa',
  limits: 'Ograničenja',
  sorting: 'Razvrstavanje',
  label: 'Oznaka',
  newLabel: 'Nova oznaka',
  editLabel: 'Uređivanje oznake',
  category: 'Kategorija',
  newCategory: 'Nova kategorija',
  editCategory: 'Uređivanje kategorije',
  events: 'Događaji',
  event: 'Događaj',
  newEvent: 'Novi događaj',
  editEvent: 'Uređivanje događaja',
  payees: 'Primatelji i platitelji',
  payee: 'Primatelj ili platitelj',
  editPayee: 'Uređivanje primatelja ili platitelja',
  analysis: 'Analiza',
  accounts: 'Računi',
  account: 'Račun',
  newAccount: 'Novi račun',
  editAccount: 'Uređivanje računa',
  settings: 'Postavke',
}

export const words = language === 'hr' ? hr : en
