import { onBeforeUnmount } from 'vue'
import type { InjectionKey } from 'vue'
import { useRouter } from 'vue-router'
import type { LocationQuery, RouteLocationNormalized, RouteLocationRaw } from 'vue-router'

import type { TransactionTexts } from '../domain/transactionDraft'

/** The fields of a transaction a new holding or a new account added from its page goes into. */
export const PICKED_FIELDS = ['instrument', 'received', 'account', 'toAccount'] as const

export type PickedField = (typeof PICKED_FIELDS)[number]

/** The query key of a holding's or an account's add page that names the transaction's field the new record goes into. */
export const PICKED_FOR = 'for'

/** The add pages a transaction's page offers beside its holding and account fields, which a form without them, such as a booking inside an import, leaves out. */
export interface NewRecordPages {
  holding(field: PickedField): RouteLocationRaw
  account(field: PickedField): RouteLocationRaw
}

export const NEW_RECORD_PAGES: InjectionKey<NewRecordPages> = Symbol('new record pages')

/** A transaction's page as it was typed when the person went to add a holding or an account for it. */
export interface HeldTransaction {
  /** The transaction page's address, which the person comes back to. */
  readonly page: string
  readonly texts: TransactionTexts
  readonly rateTyped: boolean
  readonly key: string
  /** The fields as the page opened, so coming back still counts what was typed as a change. */
  readonly opened: string
}

/**
 * The transaction typed on its add or edit page while the person adds a holding or an account for it, held in page memory. The
 * new record's add page puts it into the field it was added for, and the transaction's page takes it back on its return. A
 * reload drops it.
 */
let held: HeldTransaction | null = null

/** The field of the transaction the add page's `?for=` names, or null for an add page opened for itself. */
export function pickedFieldOf(query: LocationQuery): PickedField | null {
  const field = query[PICKED_FOR]
  return PICKED_FIELDS.find((known) => known === field) ?? null
}

/** Whether a route leads to an add page for the held transaction's field, so the transaction page holds what is typed and asks nothing. */
export function addsForTransaction(to: RouteLocationNormalized, addPages: readonly string[]): boolean {
  return addPages.includes(to.path) && pickedFieldOf(to.query) !== null
}

export function holdTransaction(transaction: HeldTransaction): void {
  held = transaction
}

/**
 * The address of the transaction page a record is being added for, or null when none is held, read by the holding's or the account's
 * add page. The held transaction lasts while that page goes back to it, by Save or Back, and goes once it leaves for anywhere else,
 * so a later Add transaction starts afresh.
 */
export function useHeldTransactionPage(): string | null {
  const router = useRouter()
  const addPage = router.currentRoute.value.path
  const stop = router.afterEach((to, _from, failure) => {
    if (failure !== undefined || to.path === addPage) return
    if (held !== null && held.page !== to.fullPath) held = null
    stop()
  })
  onBeforeUnmount(stop)
  return held?.page ?? null
}

/** Puts a record just added into the held transaction's field. */
export function pickForTransaction(field: PickedField, id: string): void {
  if (held !== null) held = { ...held, texts: { ...held.texts, [field]: id } }
}

/** The transaction held for this page, taken out of page memory, or null when none is held for it. */
export function takeTransaction(page: string): HeldTransaction | null {
  if (held === null || held.page !== page) return null
  const taken = held
  held = null
  return taken
}
