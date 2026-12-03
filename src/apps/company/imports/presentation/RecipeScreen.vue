<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'

import { TABLE_RECIPE_FIELDS } from '../domain/tableRecipes'
import { COMPANY_IMPORT_LINK, editRecipeLink, recipeNamed } from './importLinks'
import { words } from './words'
import { words as transactionWords } from '../../transactions/presentation/words'
import { useWorkbook } from '../../workbook/application/workbookStore'
import { draftOfRecipe } from '../../../../shared/recipes/domain/tableRecipeDraft'
import RecipeDetailsPage from '../../../../shared/recipes/presentation/RecipeDetailsPage.vue'
import { words as recipeWords } from '../../../../shared/recipes/presentation/words'
import type { Fact } from '../../../../shared/ui/FactGrid.vue'
import { detailsStateOf } from '../../../../shared/ui/detailsPage'

/** One import recipe by its name: the bank and currency of the account its rows go to, and how it reads a bank's export. Edit opens its edit page. */
const store = useWorkbook()
const route = useRoute()

const recipe = computed(() => (store.state.workbook === null ? null : recipeNamed(store.state.workbook.recipes, route.query.recipe)))
const pageState = computed(() => detailsStateOf(store.state, recipe.value !== null))
const currency = computed(() => recipe.value?.currency ?? store.state.workbook?.settings.currency ?? '')
const back = { to: COMPANY_IMPORT_LINK, label: transactionWords.tabs.import }
const missing = { title: words.recipe.title, line: words.recipe.missing, description: words.recipe.missingHelp, icon: 'i-lucide-file-x' }

const facts = computed((): Fact[] =>
  recipe.value === null
    ? []
    : [
        { label: recipeWords.bank, value: recipe.value.bank },
        { label: recipeWords.currency, value: currency.value },
      ],
)
</script>

<template>
  <RecipeDetailsPage
    :back="back"
    :state="pageState"
    :missing="missing"
    :recipe="recipe"
    :description="recipe === null ? '' : words.panel.readsInto(recipe.bank, currency)"
    :facts="facts"
    :fields="TABLE_RECIPE_FIELDS"
    :names="words.recipe"
    :edit-to="recipe !== null && draftOfRecipe(recipe.recipe, TABLE_RECIPE_FIELDS) !== null ? editRecipeLink(recipe) : null"
    data-testid="company-recipe-page"
  />
</template>
