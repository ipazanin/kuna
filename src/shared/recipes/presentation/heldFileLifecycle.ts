import type { Ref } from 'vue'

/** What an app's held import file lets the lifecycle read and empty. */
export interface HeldFile {
  readonly picked: Ref<File | null>
  /** Whether the held file's rows were written to the books. */
  wasWritten(): boolean
  /** Empties the read file and the person's answers to its dry run. */
  clearRead(): void
}

/** When a held import file goes: with other books, and once written when the person leaves Import. Spending and Company hold their files by it. */
export function heldFileLifecycle(held: HeldFile): { holdFor(booksKey: string): void; leave(): void; clear(): void } {
  let books: string | null = null

  function clear(): void {
    held.picked.value = null
    held.clearRead()
  }

  return {
    holdFor(booksKey: string): void {
      if (books !== null && books !== booksKey) clear()
      books = booksKey
    },
    leave(): void {
      if (held.wasWritten()) clear()
    },
    clear,
  }
}
