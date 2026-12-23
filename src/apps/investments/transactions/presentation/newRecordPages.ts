import type { InjectionKey } from 'vue'
import type { RouteLocationRaw } from 'vue-router'

import type { TransactionFormFields } from './transactionFormFields'

/** The fields of a transaction a new holding or a new account added from its page goes into. */
export const PICKED_FIELDS = ['instrument', 'received', 'account', 'toAccount'] as const

export type PickedField = (typeof PICKED_FIELDS)[number]

/** The add pages a transaction's page offers beside its holding and account fields, which a form without them, such as a booking inside an import, leaves out. */
export interface NewRecordPages {
  holding(field: PickedField): RouteLocationRaw
  account(field: PickedField): RouteLocationRaw
}

export const NEW_RECORD_PAGES: InjectionKey<NewRecordPages> = Symbol('new record pages')

/** The transaction's fields with a holding or an account just added put into the field it was added for. */
export function pickedIntoTransaction(fields: TransactionFormFields, field: PickedField, id: string): TransactionFormFields {
  return { ...fields, texts: { ...fields.texts, [field]: id } }
}
