import { computed, ref, shallowRef, watch } from 'vue'
import type { ComputedRef, Ref, ShallowRef, WatchSource } from 'vue'

import type { DetailsState } from './DetailsPage.vue'
import { detailsStateOf } from './detailsPage'
import type { BooksRead } from './detailsPage'

interface EditPageFormSetup<Form> {
  readonly books: BooksRead
  /** What the page's address names, such as the record's key and whether it adds. A change fills the page again for what it names now. */
  readonly address: readonly WatchSource[]
  /** Whether the page adds a record, or the address names one the books hold. */
  readonly found: () => boolean
  /** The form the page starts from: the record's fields, or what a new record starts in. */
  readonly fill: () => Form
}

interface EditPageForm<Form> {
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
 * the books back fills an untouched form again from the record as it is now, and never fills over what the person typed.
 */
export function useEditPageForm<Form>(setup: EditPageFormSetup<Form>): EditPageForm<Form> {
  const form = ref(null) as Ref<Form | null>
  const opened = shallowRef<Form | null>(null)
  const leaving = ref(false)
  const fillable = () => setup.books.workbook !== null && setup.found()
  const changed = computed(() => form.value !== null && !leaving.value && JSON.stringify(form.value) !== JSON.stringify(opened.value))

  function fill(): void {
    if (!fillable()) return
    const start = setup.fill()
    form.value = start
    opened.value = JSON.parse(JSON.stringify(start)) as Form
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
      if (form.value !== null && !leaving.value && !changed.value) fill()
    },
  )
  fill()

  return {
    form,
    opened,
    leaving,
    changed,
    pageState: computed(() => detailsStateOf(setup.books, form.value !== null && (setup.found() || leaving.value))),
  }
}
