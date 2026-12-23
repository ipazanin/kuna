import { onBeforeUnmount } from 'vue'
import { useRouter } from 'vue-router'
import type { LocationQuery, RouteLocationNormalized } from 'vue-router'

import type { KeptForm } from './useEditPageForm'

/** The query key of an add page that names the field of the held page the new record goes into. */
export const PICKED_FOR = 'for'

/** A page as it was typed when the person went to add a record for one of its fields, with the form as it opened. */
export interface HeldPage<Form, Field extends string> extends KeptForm<Form> {
  /** The page's address, which the person comes back to. */
  readonly page: string
  /** The fields a record added for the page can go into. */
  readonly fields: readonly Field[]
  /** The form with a record just added put into one of its fields. */
  readonly picked: (form: Form, field: Field, id: string) => Form
}

interface Held {
  readonly page: string
  pick(field: string, id: string): void
  kept(): KeptForm<unknown>
}

/**
 * The page typed on while the person adds a record for one of its fields, held in page memory. The add page puts the new record into
 * the field it was added for, and the held page takes its form back on its return. One page is held at a time, and a reload drops it.
 */
let held: Held | null = null

/** The field of the held page an add page's `?for=` names, or null for an add page opened for itself. */
export function pickedFieldOf<Field extends string>(query: LocationQuery, fields: readonly Field[]): Field | null {
  const field = query[PICKED_FOR]
  return fields.find((known) => known === field) ?? null
}

/** Whether a route leads to an add page for one of the page's fields, so the page holds what is typed and asks nothing. */
export function addsForField(to: RouteLocationNormalized, addPages: readonly string[], fields: readonly string[]): boolean {
  return addPages.includes(to.path) && pickedFieldOf(to.query, fields) !== null
}

export function holdPage<Form, Field extends string>({ page, form, opened, fields, picked }: HeldPage<Form, Field>): void {
  let typed = form
  held = {
    page,
    pick(field, id) {
      const known = fields.find((candidate) => candidate === field)
      if (known !== undefined) typed = picked(typed, known, id)
    },
    kept: () => ({ form: typed, opened }),
  }
}

/**
 * The address of the page a record is being added for, or null when none is held, read by the add page. The held page lasts while
 * the add page goes back to it, by Save or Back, and goes once it leaves for anywhere else, so a later visit starts afresh.
 */
export function useHeldPage(): string | null {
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

/** Puts a record just added into the held page's field, if it has that field. */
export function pickForHeldPage(field: string, id: string): void {
  held?.pick(field, id)
}

/** The form held for this page, taken out of page memory, or null when none is held for it. Only the page at that address holds it, so the form is that page's. */
export function takeHeldPage<Form>(page: string): KeptForm<Form> | null {
  if (held === null || held.page !== page) return null
  const taken = held.kept() as KeptForm<Form>
  held = null
  return taken
}
