import { computed, ref, shallowRef, watch } from 'vue'
import type { ComputedRef, Ref, ShallowRef, WatchSource } from 'vue'

import type { DetailsState } from './DetailsPage.vue'
import { detailsStateOf } from './detailsPage'
import type { BooksRead } from './detailsPage'

/** A form the page held on its way out, such as to add a record for one of its fields, and starts from again on its way back. */
export interface KeptForm<Form> {
  readonly form: Form
  /** The form as the page first filled it, so coming back still counts what was typed as a change. */
  readonly opened: Form
}

interface EditPageFormSetup<Shown, Form> {
  readonly books: BooksRead
  /** What the page's address names, such as the record's key and whether it adds. A change fills the page again for what it names now. */
  readonly address: readonly WatchSource[]
  /** Whether the page adds a record, which fills from none. An add page for something the books no longer hold, such as a gone loan, says false and shows the not-found state. */
  readonly adding: () => boolean
  /** The record the address names as the books hold it now, or null while they hold none. */
  readonly named: () => Shown | null
  /** Whether the page keeps the record it shows although the books no longer hold it, such as while a question about it is open, and fills nothing again meanwhile. */
  readonly holding?: () => boolean
  /**
   * The form the page starts from: the record's fields, or what a new record starts in. A sync calls it to see whether the record
   * changed, so it only reads. State the page starts over for each address, such as an open fold, belongs in a watch of the address.
   */
  readonly fill: (record: Shown | null) => Form
  /** What of the form tells a change, such as its rows without the keys they render by. The whole form when left out. */
  readonly compared?: (form: NoInfer<Form>) => unknown
  /** The form the page held on its way out for this address, which it starts from in place of a fill, or null to fill. */
  readonly kept?: () => KeptForm<NoInfer<Form>> | null
}

interface EditPageForm<Shown, Form> {
  /** The record the page shows: the one the address names, or the last one it showed while it holds or a save or a delete leaves. */
  readonly record: ComputedRef<Shown | null>
  /** The form as typed, null until the page has filled it. */
  readonly form: Ref<Form | null>
  /** A copy of the form as the page filled it, which tells what was changed since. */
  readonly opened: Readonly<ShallowRef<Form | null>>
  /** Set while a save or a delete leaves, which holds the page on the record the write may have renamed or taken out, and asks nothing on the way. */
  readonly leaving: Ref<boolean>
  readonly changed: ComputedRef<boolean>
  readonly pageState: ComputedRef<DetailsState>
}

/**
 * The open state of an edit page that fills its form once the books are read, and again for another address. A sync that brings
 * the books back with the record changed fills an untouched form again from the record as it is now, and never fills over what the
 * person typed. The page keeps showing its record while a save or a delete leaves, so it shows no not-found state on the way.
 */
export function useEditPageForm<Shown, Form>(setup: EditPageFormSetup<Shown, Form>): EditPageForm<Shown, Form> {
  const form = ref(null) as Ref<Form | null>
  const opened = shallowRef<Form | null>(null)
  const leaving = ref(false)
  const holding = (): boolean => leaving.value || (setup.holding?.() ?? false)
  const last = shallowRef<Shown | null>(null)
  watch(
    setup.named,
    (now) => {
      if (now !== null) last.value = now
    },
    { immediate: true },
  )
  const record = computed(() => setup.named() ?? (holding() ? last.value : null))
  const fillable = () => setup.books.workbook !== null && (setup.adding() || record.value !== null)
  const comparable = (fields: Form | null): string => JSON.stringify(fields === null || setup.compared === undefined ? fields : setup.compared(fields))
  const changed = computed(() => form.value !== null && !leaving.value && comparable(form.value) !== comparable(opened.value))

  function start(fields: Form, filled: Form): void {
    form.value = fields
    opened.value = JSON.parse(JSON.stringify(filled)) as Form
  }
  function fill(): void {
    if (!fillable()) return
    const kept = setup.kept?.() ?? null
    if (kept !== null) start(kept.form, kept.opened)
    else {
      const fields = setup.fill(record.value)
      start(fields, fields)
    }
  }
  watch(setup.address, () => {
    form.value = null
    fill()
  })
  watch(fillable, () => {
    if (form.value === null) fill()
  })
  watch(
    () => setup.books.workbook,
    () => {
      if (form.value === null || holding() || changed.value || !fillable()) return
      const fresh = setup.fill(record.value)
      if (comparable(fresh) !== comparable(opened.value)) start(fresh, fresh)
    },
  )
  fill()

  return {
    record,
    form,
    opened,
    leaving,
    changed,
    pageState: computed(() => detailsStateOf(setup.books, form.value !== null && (setup.adding() || record.value !== null))),
  }
}
