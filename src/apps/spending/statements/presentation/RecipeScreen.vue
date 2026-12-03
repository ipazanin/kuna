<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import UButton from '@nuxt/ui/components/Button.vue'

import { deleteRecipe } from '../application/recipeWrites'
import { STATEMENT_RECIPE_FIELDS } from '../domain/statementRecipeDraft'
import { words } from './recipeWords'
import { editRecipeLink, recipeNamed, SPENDING_SETTINGS_ROUTE } from '../../overview/presentation/spendingLinks'
import { words as screenWords } from '../../screenWords'
import { useSpendingBooks } from '../../workbook/application/spendingStore'
import { draftOfRecipe } from '../../../../shared/recipes/domain/tableRecipeDraft'
import RecipeDetailsPage from '../../../../shared/recipes/presentation/RecipeDetailsPage.vue'
import { words as recipeWords } from '../../../../shared/recipes/presentation/words'
import { useRecordWrites } from '../../../../shared/storage/presentation/useRecordWrites'
import type { Fact } from '../../../../shared/ui/FactGrid.vue'
import { detailsStateOf } from '../../../../shared/ui/detailsPage'

/**
 * One statement recipe by its name: the bank whose accounts take its rows, their currency, its kind of file and how it reads one.
 * Edit opens its edit page. A recipe the editor cannot hold, such as one written as XML, offers Delete here in place of Edit.
 */
const store = useSpendingBooks()
const writes = useRecordWrites(store)
const route = useRoute()
const router = useRouter()

const recipe = computed(() => (store.state.workbook === null ? null : recipeNamed(store.state.workbook.recipes, route.query.recipe)))
const pageState = computed(() => detailsStateOf(store.state, recipe.value !== null))
const editable = computed(() => recipe.value !== null && draftOfRecipe(recipe.value.recipe, STATEMENT_RECIPE_FIELDS) !== null)
const back = { to: SPENDING_SETTINGS_ROUTE, label: screenWords.settings }
const missing = { title: screenWords.recipe, line: words.page.missing, description: words.page.missingHelp, icon: 'i-lucide-file-x' }

const format = computed(() => (recipe.value === null ? '' : words.page.formats[recipe.value.recipe.file.format]))
const facts = computed((): Fact[] => {
  const shown = recipe.value
  if (shown === null) return []
  return [
    { label: recipeWords.bank, value: shown.bank },
    { label: recipeWords.currency, value: shown.currency ?? recipeWords.currencyFromColumn },
    { label: words.page.file, value: format.value },
  ]
})

async function remove(): Promise<void> {
  const held = recipe.value
  if (held === null) return
  if (await writes.write(words.page.deleted, (unit) => deleteRecipe(unit, held), { key: 'delete', failedTitle: words.page.notDeleted })) void router.replace(SPENDING_SETTINGS_ROUTE)
}
</script>

<template>
  <RecipeDetailsPage
    :back="back"
    :state="pageState"
    :missing="missing"
    :recipe="recipe"
    :description="recipe === null ? '' : words.page.caption(recipe.bank, format)"
    :facts="facts"
    :fields="STATEMENT_RECIPE_FIELDS"
    :names="words"
    :edit-to="recipe !== null && editable ? editRecipeLink(recipe, false) : null"
    data-testid="spending-recipe-page"
  >
    <template v-if="recipe !== null && !editable" #actions>
      <UButton
        :label="recipeWords.page.delete"
        icon="i-lucide-trash-2"
        color="error"
        variant="ghost"
        :loading="writes.saving('delete')"
        :disabled="writes.busy.value || writes.refused.value"
        data-testid="spending-recipe-page-delete"
        @click="remove"
      />
    </template>
  </RecipeDetailsPage>
</template>
