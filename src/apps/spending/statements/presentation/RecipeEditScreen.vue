<script setup lang="ts">
import { computed, ref, useTemplateRef, watch } from 'vue'
import { useRoute } from 'vue-router'

import { deleteRecipe, newRecipeId, saveRecipe } from '../application/recipeWrites'
import { placeOfStatementProblem, STATEMENT_RECIPE_FIELDS, statementRecipeOf } from '../domain/statementRecipeDraft'
import { useHeldImport } from './heldImport'
import { words as recipeWords } from './recipeWords'
import { words } from './words'
import { bankNamesOf } from '../../accounts/domain/bankNames'
import { recipeFromImport, recipeLink, recipeNamed, SPENDING_IMPORT_LINK, SPENDING_RECIPE_EDIT_ROUTE, SPENDING_SETTINGS_ROUTE } from '../../overview/presentation/spendingLinks'
import { words as screenWords } from '../../screenWords'
import { useSpendingBooks } from '../../workbook/application/spendingStore'
import { currencyCodeOf, EURO } from '../../../../shared/money/currencyCode'
import { likeliestHeaderRow } from '../../../../shared/recipes/domain/headerRow'
import { draftOfRecipe } from '../../../../shared/recipes/domain/tableRecipeDraft'
import type { TableRecipeDraft } from '../../../../shared/recipes/domain/tableRecipeDraft'
import { NO_RECIPE_ERRORS, recipeErrorsOf } from '../../../../shared/recipes/presentation/recipeErrors'
import RecipeEditPage from '../../../../shared/recipes/presentation/RecipeEditPage.vue'
import { useRecordWrites } from '../../../../shared/storage/presentation/useRecordWrites'
import { detailsStateOf, useHeldRecord } from '../../../../shared/ui/detailsPage'

/**
 * Adds a statement recipe, or edits the one `?recipe=` names. Opened from Import it picks columns from the header row of the file
 * Import holds and goes back to Import, which reads the file again. Opened from Settings the columns are typed. Save keeps the
 * recipe in one write with one Undo, and so does Delete.
 */
const store = useSpendingBooks()
const writes = useRecordWrites(store)
const route = useRoute()
const held = useHeldImport()
const page = useTemplateRef('page')

const NEW_DRAFT: TableRecipeDraft = { name: '', date: { column: '', format: 'dd.MM.yyyy' }, amount: { column: '' }, mark: 'comma', columns: {}, kinds: [{ kind: 'payment', test: null }] }

const book = computed(() => store.state.workbook)
const adding = computed(() => route.path !== SPENDING_RECIPE_EDIT_ROUTE)
const fromImport = computed(() => recipeFromImport(route.query))
const deleting = ref(false)
const { record: recipe } = useHeldRecord(
  () => (adding.value || book.value === null ? null : recipeNamed(book.value.recipes, route.query.recipe)),
  () => deleting.value,
)
/** The recipe as the editor holds it, or null for one written in a way the editor cannot hold, which only its page deletes. */
const opened = computed(() => (recipe.value === null ? null : draftOfRecipe(recipe.value.recipe, STATEMENT_RECIPE_FIELDS)))
const pageState = computed(() => detailsStateOf(store.state, adding.value || opened.value !== null))

const back = computed(() => {
  if (fromImport.value) return { to: SPENDING_IMPORT_LINK, label: words.tabs.import }
  return recipe.value === null ? { to: SPENDING_SETTINGS_ROUTE, label: screenWords.settings } : { to: recipeLink(recipe.value), label: recipe.value.recipe.name }
})
const missing = { title: screenWords.recipe, line: recipeWords.page.missing, description: recipeWords.page.missingHelp, icon: 'i-lucide-file-x' }

/** The header row of the file Import holds, when Import opened the page, or null to type the columns. */
const columns = computed(() => {
  const loaded = held.loaded.value
  if (!fromImport.value || loaded === null) return null
  const at = likeliestHeaderRow(loaded.cells.texts)
  return at === null ? null : loaded.cells.texts[at]!.filter((cell) => cell.trim() !== '')
})

const draft = ref<TableRecipeDraft>(NEW_DRAFT)
const bank = ref('')
const currency = ref<string>(EURO)
const newId = newRecipeId()

const fieldsKey = (): string => JSON.stringify([draft.value, bank.value, currency.value])
const openedKey = ref('')

// The fields start from the recipe once the books are read, and again when the address names another one.
watch(
  [() => book.value !== null, () => recipe.value?.id],
  ([read]) => {
    if (!read || deleting.value) return
    draft.value = opened.value ?? NEW_DRAFT
    bank.value = recipe.value?.bank ?? ''
    currency.value = recipe.value === null ? EURO : (recipe.value.currency ?? '')
    openedKey.value = fieldsKey()
  },
  { immediate: true },
)
const changed = computed(() => fieldsKey() !== openedKey.value)

const banks = computed(() => bankNamesOf([...(book.value?.accounts ?? []), ...(book.value?.recipes ?? [])]))
const made = computed(() => statementRecipeOf(recipe.value?.id ?? newId, draft.value, bank.value, currencyCodeOf(currency.value)))
const errors = computed(() =>
  'problems' in made.value ? recipeErrorsOf(made.value.problems.map((problem) => ({ place: placeOfStatementProblem(problem), text: recipeWords.problems[problem.kind] }))) : NO_RECIPE_ERRORS,
)

async function save(): Promise<void> {
  if (!('saved' in made.value)) return
  const { saved } = made.value
  if (await writes.write(recipeWords.page.saved, (unit) => saveRecipe(unit, recipe.value, saved), { key: 'save', failedTitle: recipeWords.page.notSaved })) {
    page.value?.leave(fromImport.value ? SPENDING_IMPORT_LINK : recipeLink(saved))
  }
}

async function remove(): Promise<void> {
  const shown = recipe.value
  if (shown === null) return
  deleting.value = true
  if (await writes.write(recipeWords.page.deleted, (unit) => deleteRecipe(unit, shown), { key: 'delete', failedTitle: recipeWords.page.notDeleted })) {
    page.value?.leaveTo(fromImport.value ? SPENDING_IMPORT_LINK : SPENDING_SETTINGS_ROUTE)
  } else deleting.value = false
}
</script>

<template>
  <RecipeEditPage
    ref="page"
    v-model:draft="draft"
    v-model:bank="bank"
    v-model:currency="currency"
    :back="back"
    :state="pageState"
    :title="adding ? screenWords.newRecipe : screenWords.editRecipe"
    :description="recipeWords.page.description"
    :missing="missing"
    :adding="adding"
    :fields="STATEMENT_RECIPE_FIELDS"
    :field-labels="recipeWords.fields"
    :kind-labels="recipeWords.kinds"
    :columns="columns"
    :banks="banks"
    :errors="errors"
    :changed="changed"
    :saving="writes.saving('save')"
    :deleting="writes.saving('delete')"
    :changes-refused="writes.busy.value || writes.refused.value"
    data-testid="spending-recipe-edit-page"
    @save="save"
    @delete="remove"
  />
</template>
