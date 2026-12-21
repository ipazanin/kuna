<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import { useRoute } from 'vue-router'

import { deleteRecipe, newRecipeId, saveRecipe } from '../application/recipeWrites'
import { accountNamedIn, fileShapeOf } from '../domain/recipeGuess'
import { companyTableRecipeOf, placeOfTableProblem, TABLE_RECIPE_FIELDS, tableRecipesOf } from '../domain/tableRecipes'
import { useHeldCompanyImport } from './heldImport'
import { COMPANY_IMPORT_LINK, COMPANY_RECIPE_EDIT_ROUTE, recipeLink, recipeNamed } from './importLinks'
import { words } from './words'
import { words as transactionWords } from '../../transactions/presentation/words'
import { accountBankNames } from '../../workbook/domain/accountBanks'
import { useWorkbook } from '../../workbook/application/workbookStore'
import { currencyCodeOf } from '../../../../shared/money/currencyCode'
import { draftOfRecipe } from '../../../../shared/recipes/domain/tableRecipeDraft'
import type { TableRecipeDraft } from '../../../../shared/recipes/domain/tableRecipeDraft'
import { NO_RECIPE_ERRORS, recipeErrorsOf } from '../../../../shared/recipes/presentation/recipeErrors'
import RecipeEditPage from '../../../../shared/recipes/presentation/RecipeEditPage.vue'
import type { RecipeForm } from '../../../../shared/recipes/presentation/RecipeEditPage.vue'
import { useRecordWrites } from '../../../../shared/storage/presentation/useRecordWrites'
import { useHeldRecord } from '../../../../shared/ui/detailsPage'
import { useEditPageForm } from '../../../../shared/ui/useEditPageForm'

/**
 * Adds an import recipe, or edits the one `?recipe=` names. A new one starts from what the file Import holds looks like, with the
 * bank and currency of the account the file names, and both pick columns from that file's header row while Import reads it with the
 * recipe. Save keeps the recipe in one write with one Undo and goes back with it picked, so Import shows its dry run. Delete goes
 * back to Import on the first recipe that fits the file.
 */
const store = useWorkbook()
const writes = useRecordWrites(store)
const route = useRoute()
const held = useHeldCompanyImport()
const page = useTemplateRef('page')

const EMPTY_DRAFT: TableRecipeDraft = { name: '', date: { column: '', format: 'dd.MM.yyyy' }, amount: { column: '' }, mark: 'comma', columns: {}, kinds: [{ kind: 'entry', test: null }] }

const workbook = computed(() => store.state.workbook)
const adding = computed(() => route.path !== COMPANY_RECIPE_EDIT_ROUTE)
const named = computed(() => (adding.value || workbook.value === null ? null : recipeNamed(workbook.value.recipes, route.query.recipe)))
/** The recipe as the editor holds it, or null for one written in a way the editor cannot hold. */
const editable = computed(() => (named.value === null ? null : draftOfRecipe(named.value.recipe, TABLE_RECIPE_FIELDS)))

/** The cells of the file Import holds while the page edits the recipe for it: a new one, or the one Import reads the file with. */
function heldCellsFor(shown: { readonly id: unknown } | null) {
  const loaded = held.loaded.value
  return loaded?.kind === 'table' && (adding.value || held.recipeChoice.value === String(shown?.id)) ? loaded.cells : null
}

/** The recipe's fields, or a new one's from the held file's look with the bank and currency of the account the file names. */
function fillRecipe(): RecipeForm {
  const book = workbook.value
  const fileCells = heldCellsFor(named.value)
  const account = fileCells === null || book === null ? null : accountNamedIn(fileCells, book.accounts)
  return {
    draft: editable.value ?? (fileCells === null ? null : fileShapeOf(fileCells)?.guess) ?? EMPTY_DRAFT,
    bank: named.value?.bank ?? account?.bank ?? '',
    currency: named.value?.currency ?? (account?.currency || (book?.settings.currency ?? '')),
  }
}

const { form, leaving, changed, pageState } = useEditPageForm({
  books: store.state,
  address: [adding, () => route.query.recipe],
  found: () => adding.value || editable.value !== null,
  fill: fillRecipe,
})
/** The recipe while the page shows it, held while a save or delete leaves, so its title and Delete stay until the page is gone. */
const { record: recipe } = useHeldRecord(
  () => named.value,
  () => leaving.value,
)

const cells = computed(() => heldCellsFor(recipe.value))
const forHeldFile = computed(() => cells.value !== null)
/** Back and Save both go to Import for a new recipe or the held file's recipe, and otherwise back to the recipe's own page. */
const back = computed(() =>
  recipe.value === null || forHeldFile.value ? { to: COMPANY_IMPORT_LINK, label: transactionWords.tabs.import } : { to: recipeLink(recipe.value), label: recipe.value.recipe.name },
)
const missing = { title: words.recipe.title, line: words.recipe.missing, description: words.recipe.missingHelp, icon: 'i-lucide-file-x' }

const shape = computed(() => (cells.value === null ? null : fileShapeOf(cells.value)))

const newId = newRecipeId()

const banks = computed(() => accountBankNames([...(workbook.value?.accounts ?? []), ...(workbook.value?.recipes ?? [])]))
const made = computed(() => {
  const typed = form.value ?? { draft: EMPTY_DRAFT, bank: '', currency: '' }
  return companyTableRecipeOf(recipe.value?.id ?? newId, typed.draft, typed.bank, currencyCodeOf(typed.currency.trim().toUpperCase()))
})
const errors = computed(() =>
  'problems' in made.value ? recipeErrorsOf(made.value.problems.map((problem) => ({ place: placeOfTableProblem(problem), text: words.recipe.problems[problem.kind] }))) : NO_RECIPE_ERRORS,
)

async function save(): Promise<void> {
  if (!('saved' in made.value)) return
  const { saved } = made.value
  const exit = recipe.value === null || forHeldFile.value ? COMPANY_IMPORT_LINK : recipeLink(saved)
  if (!(await writes.write(words.recipe.saved, (unit) => saveRecipe(unit, recipe.value, saved), { key: 'save', failedTitle: words.recipe.notSaved }))) return
  leaving.value = true
  if (forHeldFile.value) held.recipeChoice.value = String(saved.id)
  page.value?.leave(exit)
}

async function remove(): Promise<void> {
  const shown = recipe.value
  if (shown === null) return
  leaving.value = true
  const picked = forHeldFile.value
  if (await writes.write(words.recipe.deleted, (unit) => deleteRecipe(unit, shown), { key: 'delete', failedTitle: words.recipe.notDeleted })) {
    if (picked) held.pickFirstFitting(tableRecipesOf(store.state.workbook?.recipes ?? []))
    page.value?.leaveTo(COMPANY_IMPORT_LINK)
  } else leaving.value = false
}
</script>

<template>
  <RecipeEditPage
    ref="page"
    v-model:form="form"
    :back="back"
    :state="pageState"
    :title="adding ? words.recipe.addTitle : words.recipe.editTitle"
    :description="words.recipe.description"
    :missing="missing"
    :adding="adding"
    :fields="TABLE_RECIPE_FIELDS"
    :field-labels="words.recipe.fields"
    :kind-labels="words.recipe.kinds"
    :columns="shape?.headers ?? null"
    :banks="banks"
    :errors="errors"
    :changed="changed"
    :saving="writes.saving('save')"
    :deleting="writes.saving('delete')"
    :changes-refused="writes.busy.value || writes.refused.value"
    :row-currencies="false"
    data-testid="company-recipe-edit-page"
    @save="save"
    @delete="remove"
  />
</template>
