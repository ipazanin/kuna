import { onBeforeUnmount, ref, watch } from 'vue'
import type { Ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'

/** Where a search's text is kept: read from, and written to after a pause. */
export interface SearchKeeper {
  read(): string
  write(text: string): void
}

/** The address key every list's search is kept under. A screen holds one such search, so no two share it. */
const SEARCH_KEY = 'q'

/** How long typing pauses before the text is written, so the address is not rewritten on every key. */
const PAUSE_MS = 250

/** The search kept in the address under `?q=`, which a change replaces rather than pushes, so Back leaves the page with its search. */
function addressKeeper(): SearchKeeper {
  const route = useRoute()
  const router = useRouter()
  return {
    read: () => {
      const kept = route.query[SEARCH_KEY]
      return typeof kept === 'string' ? kept : ''
    },
    write: (text) => {
      const { [SEARCH_KEY]: _replaced, ...others } = route.query
      void router.replace({ query: text === '' ? others : { ...others, [SEARCH_KEY]: text }, hash: route.hash })
    },
  }
}

/**
 * The text of a list's search, kept in the address, so a link shows the same rows and Back returns to them. The field shows each
 * key at once and the address takes the text after a pause. A keeper other than the address, such as Company's filters, which
 * write `?q=` themselves, keeps it instead. A change of the address, such as Back, sets the field unless typing is still waiting
 * to be written.
 */
export function useAddressSearch(keeper: SearchKeeper = addressKeeper()): Ref<string> {
  const text = ref(keeper.read())
  let pending: ReturnType<typeof setTimeout> | undefined

  watch(text, (typed) => {
    clearTimeout(pending)
    pending = setTimeout(() => {
      pending = undefined
      if (typed !== keeper.read()) keeper.write(typed)
    }, PAUSE_MS)
  })
  watch(
    () => keeper.read(),
    (kept) => {
      if (pending === undefined && kept !== text.value) text.value = kept
    },
  )
  onBeforeUnmount(() => clearTimeout(pending))
  return text
}
