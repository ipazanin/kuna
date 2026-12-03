import { ref, shallowRef } from 'vue'
import type { Ref } from 'vue'

import type { LoadedImportFile } from '../application/importStatements'
import { fittingRecipes } from '../domain/tableRecipes'
import type { TableRecipe } from '../domain/tableRecipes'
import { loadImportFile } from '../infrastructure/importFiles'
import { forgetAnswers, noAnswers } from './useDryRun'
import type { DryRunAnswers } from './useDryRun'

/**
 * The statement file dropped on Company's Import, the recipe picked for it and the person's answers to its dry run, held in page
 * memory. A trip to a recipe's page and back keeps them, and a reload drops them. An import once written stays while Import shows,
 * and goes when the person leaves Import.
 */
const picked = shallowRef<File | null>(null)
const loading = ref(false)
const loadFailure = ref<string | null>(null)
// Shallow, so the parsed document and the cells stay plain objects.
const loaded = shallowRef<LoadedImportFile | null>(null)
const recipeChoice = ref('')
const imported = ref<ReadonlySet<string> | null>(null)
const answers = noAnswers()
let books: string | null = null

export interface HeldCompanyImport {
  /** The file as the drop place holds it, which choosing again empties while the read file stays. */
  readonly picked: Readonly<Ref<File | null>>
  readonly loading: Readonly<Ref<boolean>>
  /** Why the file could not be read, or null. */
  readonly loadFailure: Readonly<Ref<string | null>>
  readonly loaded: Readonly<Ref<LoadedImportFile | null>>
  /** The picked recipe's id, or blank for none. */
  readonly recipeChoice: Ref<string>
  /** The rows the last confirmed import wrote, by account and bank reference, or null before one. */
  readonly imported: Ref<ReadonlySet<string> | null>
  readonly answers: DryRunAnswers
  /** Takes the file the drop place holds and reads a new one, on the first of `recipes` that fits it. */
  take(file: File | null, recipes: readonly TableRecipe[]): Promise<void>
  /** Reads a file's bytes as a newly dropped file, on the first of `recipes` that fits it. */
  load(fileName: string, bytes: () => Promise<ArrayBuffer>, recipes: readonly TableRecipe[]): Promise<void>
  /** Picks the first of `recipes` that fits the held file, or none. */
  pickFirstFitting(recipes: readonly TableRecipe[]): void
  /** Import is left. An import already written is dropped, and one not written yet waits for the person's return. */
  leave(): void
  clear(): void
  /** Import shows these books. What was held for other books is dropped, so their file's dry run never shows against these. */
  holdFor(booksKey: string): void
}

export function useHeldCompanyImport(): HeldCompanyImport {
  return { picked, loading, loadFailure, loaded, recipeChoice, imported, answers, take, load, pickFirstFitting, leave, clear, holdFor }
}

async function take(file: File | null, recipes: readonly TableRecipe[]): Promise<void> {
  picked.value = file
  if (file !== null) await load(file.name, () => file.arrayBuffer(), recipes)
}

async function load(fileName: string, bytes: () => Promise<ArrayBuffer>, recipes: readonly TableRecipe[]): Promise<void> {
  clearRead()
  loading.value = true
  try {
    loaded.value = await loadImportFile(fileName, await bytes())
    pickFirstFitting(recipes)
  } catch (failure) {
    loadFailure.value = failure instanceof Error ? failure.message : String(failure)
  } finally {
    loading.value = false
  }
}

function pickFirstFitting(recipes: readonly TableRecipe[]): void {
  const file = loaded.value
  const fit = file?.kind === 'table' ? fittingRecipes(file.cells, recipes)[0] : undefined
  recipeChoice.value = fit === undefined ? '' : String(fit.saved.id)
}

function leave(): void {
  if (imported.value !== null) clear()
}

function holdFor(booksKey: string): void {
  if (books !== null && books !== booksKey) clear()
  books = booksKey
}

function clear(): void {
  picked.value = null
  clearRead()
}

function clearRead(): void {
  loadFailure.value = null
  loaded.value = null
  recipeChoice.value = ''
  imported.value = null
  forgetAnswers(answers)
}
