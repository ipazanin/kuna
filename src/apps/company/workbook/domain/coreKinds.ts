import type { RuleTabRow } from '../../rules/domain/readRules'
import type { SettingRow } from '../../../../shared/storage/domain/settingRows'
import type { AccountRecord } from './accountsReading'
import type { BillingItem } from './billingPlan'
import type { CategoryRecord } from './categoriesReading'
import type { ClientRecord } from './clientsReading'
import type { CompanyBookProblem } from './companyBookProblem'
import type { Dismissal } from './dismissals'
import type { HeldStatement } from './heldStatements'
import type { LedgerEntry } from './ledgerReading'
import { recordKind } from '../../../../shared/storage/domain/recordKind'
import type { ItemRecord } from './splitsReading'
import type { SplitTabRow } from './splitsReading'
import type { Counterparty, Invoice } from './workbook'
import type { Label } from '../../../../shared/categorising/domain/labels'
import type { SavedRecipe } from '../../../../shared/recipes/domain/savedRecipe'

export const LEDGER_RECORDS = recordKind<LedgerEntry, CompanyBookProblem>('ledger-row', {
  en: { one: 'ledger row', many: 'ledger rows', article: 'a' },
  hr: { one: 'stavka evidencije', of: 'stavke evidencije', few: 'stavke evidencije', other: 'stavki evidencije', gender: 'feminine' },
})
export const CATEGORY_RECORDS = recordKind<CategoryRecord, CompanyBookProblem>('category', {
  en: { one: 'category', many: 'categories', article: 'a' },
  hr: { one: 'kategorija', of: 'kategorije', few: 'kategorije', other: 'kategorija', gender: 'feminine' },
})
export const ACCOUNT_RECORDS = recordKind<AccountRecord, CompanyBookProblem>('account', {
  en: { one: 'account', many: 'accounts', article: 'an' },
  hr: { one: 'račun u banci', of: 'računa u banci', few: 'računa u banci', other: 'računa u banci', gender: 'masculine' },
})
export const SETTING_RECORDS = recordKind<SettingRow, CompanyBookProblem>('setting', {
  en: { one: 'setting', many: 'settings', article: 'a' },
  hr: { one: 'postavka', of: 'postavke', few: 'postavke', other: 'postavki', gender: 'feminine' },
})
export const RULE_RECORDS = recordKind<RuleTabRow, CompanyBookProblem>('rule', {
  en: { one: 'rule', many: 'rules', article: 'a' },
  hr: { one: 'pravilo', of: 'pravila', few: 'pravila', other: 'pravila', gender: 'neuter' },
})
export const INVOICE_RECORDS = recordKind<Invoice, CompanyBookProblem>('invoice', {
  en: { one: 'invoice', many: 'invoices', article: 'an' },
  hr: { one: 'račun', of: 'računa', few: 'računa', other: 'računa', gender: 'masculine' },
})
export const CLIENT_RECORDS = recordKind<ClientRecord, CompanyBookProblem>('client', {
  en: { one: 'client', many: 'clients', article: 'a' },
  hr: { one: 'klijent', of: 'klijenta', few: 'klijenta', other: 'klijenata', gender: 'masculine' },
})
export const BILLING_RECORDS = recordKind<BillingItem, CompanyBookProblem>('billing-item', {
  en: { one: 'plan row', many: 'plan rows', article: 'a' },
  hr: { one: 'stavka plana', of: 'stavke plana', few: 'stavke plana', other: 'stavki plana', gender: 'feminine' },
})
export const SPLIT_PART_RECORDS = recordKind<SplitTabRow, CompanyBookProblem>('split-part', {
  en: { one: 'split part', many: 'split parts', article: 'a' },
  hr: { one: 'dio podjele', of: 'dijela podjele', few: 'dijela podjele', other: 'dijelova podjele', gender: 'masculine' },
})
export const ITEM_RECORDS = recordKind<ItemRecord, CompanyBookProblem>('item', {
  en: { one: 'part of a ledger row', many: 'parts of ledger rows', article: 'a' },
  hr: { one: 'dio stavke evidencije', of: 'dijela stavke evidencije', few: 'dijela stavke evidencije', other: 'dijelova stavke evidencije', gender: 'masculine' },
})
export const DISMISSAL_RECORDS = recordKind<Dismissal, CompanyBookProblem>('dismissal', {
  en: { one: 'dismissed suggestion', many: 'dismissed suggestions', article: 'a' },
  hr: { one: 'odbačeni prijedlog', of: 'odbačenog prijedloga', few: 'odbačena prijedloga', other: 'odbačenih prijedloga', gender: 'masculine' },
})
export const HELD_STATEMENT_RECORDS = recordKind<HeldStatement, CompanyBookProblem>('held-statement', {
  en: { one: 'held statement', many: 'held statements', article: 'a' },
  hr: { one: 'zadržani izvod', of: 'zadržanog izvoda', few: 'zadržana izvoda', other: 'zadržanih izvoda', gender: 'masculine' },
})
export const LABEL_RECORDS = recordKind<Label, CompanyBookProblem>('label', {
  en: { one: 'label', many: 'labels', article: 'a' },
  hr: { one: 'oznaka', of: 'oznake', few: 'oznake', other: 'oznaka', gender: 'feminine' },
})
export const RECIPE_RECORDS = recordKind<SavedRecipe, CompanyBookProblem>('recipe', {
  en: { one: 'recipe', many: 'recipes', article: 'a' },
  hr: { one: 'recept', of: 'recepta', few: 'recepta', other: 'recepata', gender: 'masculine' },
})
export const COUNTERPARTY_RECORDS = recordKind<Counterparty, CompanyBookProblem>('counterparty', {
  en: { one: 'merged counterparty', many: 'merged counterparties', article: 'a' },
  hr: { one: 'spojena druga strana', of: 'spojene druge strane', few: 'spojene druge strane', other: 'spojenih drugih strana', gender: 'feminine' },
})
