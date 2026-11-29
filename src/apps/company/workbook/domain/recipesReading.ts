import { savedRecipeCodec } from '../../../../shared/recipes/domain/savedRecipe'
import type { SavedRecipe } from '../../../../shared/recipes/domain/savedRecipe'
import { refusedProblems } from '../../../../shared/storage/domain/recordsRead'
import type { Reading, RecordsRead } from '../../../../shared/storage/domain/recordsRead'
import type { CompanyBookProblem } from './companyBookProblem'
import { RECIPE_RECORDS } from './coreKinds'

export const RECIPE_CODEC = savedRecipeCodec(RECIPE_RECORDS)

export function readRecipes(read: RecordsRead<SavedRecipe, CompanyBookProblem>): Reading<SavedRecipe, CompanyBookProblem> {
  return { facts: read.records.map((stored) => stored.record), problems: refusedProblems(read) }
}
