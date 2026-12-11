import type { Ref } from 'vue'

/** What an app's held import file lets the lifecycle read and empty. */
export interface HeldFile {
  readonly picked: Ref<File | null>
  /** Whether the held file's rows were written to the books. */
  wasWritten(): boolean
  /** Empties the read file and the person's answers to its dry run. */
  clearRead(): void
}

/**
 * What an import holds in page memory goes once other books are on screen, so it never opens against them. The returned function
 * takes the key of the books on screen each time they change, and `drop` empties what is held. Every app's held import goes by it.
 */
export function heldForBooks(drop: () => void): (booksKey: string) => void {
  let books: string | null = null
  return (booksKey) => {
    if (books !== null && books !== booksKey) drop()
    books = booksKey
  }
}

/** When a held import file goes once written: when the person leaves Import. Spending and Company hold their files by it, and drop them with other books by `heldForBooks`. */
export function heldFileLifecycle(held: HeldFile): { leave(): void; clear(): void } {
  function clear(): void {
    held.picked.value = null
    held.clearRead()
  }

  return {
    leave(): void {
      if (held.wasWritten()) clear()
    },
    clear,
  }
}
