import type { RouteLocationRaw } from 'vue-router'

import { COMPANY_TRANSACTIONS_ROUTE } from '../../transactions/presentation/transactionsLinks'
import { RECIPE_RECORDS } from '../../workbook/domain/coreKinds'
import type { SavedRecipe } from '../../../../shared/recipes/domain/savedRecipe'
import { keyOfRecordId, recordIdOf } from '../../../../shared/storage/domain/recordId'

/** The statement import, on the Import tab of Transactions. A string, since a sync step's link takes one. */
export const COMPANY_IMPORT_LINK = `${COMPANY_TRANSACTIONS_ROUTE}?tab=import`

/** One import recipe's page, named by its bare UUID in `?recipe=`. */
export const COMPANY_RECIPE_ROUTE = '/company/recipe'

/** The page that adds an import recipe, started from the file Import holds. */
export const COMPANY_RECIPE_NEW_ROUTE = '/company/recipe/new'

/** The page that edits the import recipe its bare UUID names in `?recipe=`. */
export const COMPANY_RECIPE_EDIT_ROUTE = '/company/recipe/edit'

/** An import recipe's page. */
export function recipeLink(recipe: Pick<SavedRecipe, 'id'>): RouteLocationRaw {
  return { path: COMPANY_RECIPE_ROUTE, query: { recipe: keyOfRecordId(RECIPE_RECORDS, recipe.id) } }
}

/** The page that edits an import recipe. */
export function editRecipeLink(recipe: Pick<SavedRecipe, 'id'>): RouteLocationRaw {
  return { path: COMPANY_RECIPE_EDIT_ROUTE, query: { recipe: keyOfRecordId(RECIPE_RECORDS, recipe.id) } }
}

/** The import recipe a page's `?recipe=` names, or null when the books hold none by that key. */
export function recipeNamed(recipes: readonly SavedRecipe[], key: unknown): SavedRecipe | null {
  return typeof key === 'string' && key !== '' ? (recipes.find((recipe) => recipe.id === recordIdOf(RECIPE_RECORDS, key)) ?? null) : null
}
