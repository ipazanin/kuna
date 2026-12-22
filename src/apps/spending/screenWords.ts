import { language } from '../../shared/text/language'
import type { Translation } from '../../shared/text/translation'

// Croatian addresses the reader as vi, written lowercase inside a sentence.

/** The title of each Spending screen, as its menu item and the browser tab name it. A page that adds or edits a record takes its page title. */
export const en = {
  overview: 'Overview',
  entries: 'Entries',
  entry: 'Entry',
  sharedCost: 'Shared cost',
  addSharedCostTopBar: 'Add a shared cost',
  editSharedCostTopBar: 'Edit a shared cost',
  quickAdds: 'Quick adds',
  quickAdd: 'Quick add',
  limits: 'Limits',
  limit: 'Limit',
  sorting: 'Sorting',
  label: 'Label',
  rule: 'Rule',
  recipe: 'Statement recipe',
  category: 'Category',
  events: 'Events',
  event: 'Event',
  payees: 'Payees',
  payeesTopBar: 'Payees',
  payee: 'Payee',
  editPayeeTopBar: 'Edit payee details',
  analysis: 'Analysis',
  accounts: 'Accounts',
  account: 'Account',
  settings: 'Settings',
}

export const hr: Translation<typeof en> = {
  overview: 'Pregled',
  entries: 'Unosi',
  entry: 'Unos',
  sharedCost: 'Zajednički trošak',
  addSharedCostTopBar: 'Dodaj trošak',
  editSharedCostTopBar: 'Uredi trošak',
  quickAdds: 'Brzi unosi',
  quickAdd: 'Brzi unos',
  limits: 'Ograničenja',
  limit: 'Ograničenje',
  sorting: 'Razvrstavanje',
  label: 'Oznaka',
  rule: 'Pravilo',
  recipe: 'Recept za izvode',
  category: 'Kategorija',
  events: 'Događaji',
  event: 'Događaj',
  payees: 'Primatelji i platitelji',
  payeesTopBar: 'Primatelji',
  payee: 'Primatelj ili platitelj',
  editPayeeTopBar: 'Uredi pojedinosti',
  analysis: 'Analiza',
  accounts: 'Računi',
  account: 'Račun',
  settings: 'Postavke',
}

export const words = language === 'hr' ? hr : en
