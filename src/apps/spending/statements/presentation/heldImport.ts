import { ref, shallowRef } from 'vue'
import type { Ref } from 'vue'

import { words } from './words'
import type { TwinAnswer } from '../../../../shared/money/lookAlikeBookings'
import type { TableCells } from '../../../../shared/recipes/domain/tableRows'
import { tableFileCells } from '../../../../shared/recipes/infrastructure/recipeFile'

/** A dropped statement file read into its cells, under its name, with the file itself, which the chat gets when asked about it. */
export interface LoadedStatementFile {
  readonly file: File
  readonly name: string
  readonly cells: TableCells
}

/**
 * The statement file dropped on Spending's Import and the person's answers to its dry run, held in page memory. A trip to an
 * account's or a recipe's edit page and back keeps them, and a reload drops them. An import once written stays while Import shows, so its
 * Undo brings the dry run back, and goes when the person leaves Import.
 */
const picked = shallowRef<File | null>(null)
const loading = ref(false)
const unreadable = ref<string | null>(null)
const loaded = shallowRef<LoadedStatementFile | null>(null)
const twinAnswers = ref<Readonly<Record<string, TwinAnswer>>>({})
const giving = ref<ReadonlySet<string>>(new Set())
let written = false
let books: string | null = null

export interface HeldImport {
  /** The file as the drop place holds it, which choosing again empties while the read file stays. */
  readonly picked: Readonly<Ref<File | null>>
  readonly loading: Readonly<Ref<boolean>>
  /** Why the file could not be read, or null. */
  readonly unreadable: Readonly<Ref<string | null>>
  readonly loaded: Readonly<Ref<LoadedStatementFile | null>>
  /** What the person said of the file's rows that look like rows the AI copied, by the row's key. */
  readonly twinAnswers: Ref<Readonly<Record<string, TwinAnswer>>>
  /** The accounts whose days the person gives to the statement file with this import, by id. */
  readonly giving: Ref<ReadonlySet<string>>
  /** Takes the file the drop place holds and reads a new one, with no answers yet. */
  take(file: File | null): Promise<void>
  /** The held file's rows were written to the books. */
  imported(): void
  /** Import is left. An import already written is dropped, and one not written yet waits for the person's return. */
  leave(): void
  clear(): void
  /** Import shows these books. What was held for other books is dropped, so their file's dry run never shows against these. */
  holdFor(booksKey: string): void
}

export function useHeldImport(): HeldImport {
  return { picked, loading, unreadable, loaded, twinAnswers, giving, take, imported, leave, clear, holdFor }
}

function holdFor(booksKey: string): void {
  if (books !== null && books !== booksKey) clear()
  books = booksKey
}

async function take(file: File | null): Promise<void> {
  picked.value = file
  if (file === null) return
  clearRead()
  loading.value = true
  try {
    loaded.value = { file, name: file.name, cells: await tableFileCells(file.name, await file.arrayBuffer()) }
  } catch (failure) {
    unreadable.value = words.import.unreadable(failure instanceof Error ? failure.message : String(failure))
  } finally {
    loading.value = false
  }
}

function imported(): void {
  written = true
}

function leave(): void {
  if (written) clear()
}

function clear(): void {
  picked.value = null
  clearRead()
}

function clearRead(): void {
  unreadable.value = null
  loaded.value = null
  twinAnswers.value = {}
  giving.value = new Set()
  written = false
}
