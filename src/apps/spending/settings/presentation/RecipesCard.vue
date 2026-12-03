<script setup lang="ts">
import { computed } from 'vue'
import UButton from '@nuxt/ui/components/Button.vue'

import { words } from './words'
import { newRecipeLink, recipeLink } from '../../overview/presentation/spendingLinks'
import { words as recipeWords } from '../../statements/presentation/recipeWords'
import { useSpendingBooks } from '../../workbook/application/spendingStore'
import AppCard from '../../../../shared/ui/AppCard.vue'
import ListRow from '../../../../shared/ui/ListRow.vue'

/**
 * The recipes the Spending file keeps for banks' statement files, each by its name, bank and format, each opening its page.
 * Add recipe opens the page that adds one with the columns typed, also on a file that keeps none yet.
 */
const store = useSpendingBooks()

const recipes = computed(() => store.state.workbook?.recipes ?? [])
</script>

<template>
  <AppCard :title="words.recipes.title" :subtitle="words.recipes.subtitle" data-testid="spending-recipes">
    <ul v-if="recipes.length > 0" class="flex flex-col divide-y divide-default pt-1">
      <li v-for="saved in recipes" :key="saved.id">
        <ListRow :to="recipeLink(saved)" :title="saved.recipe.name" :caption="recipeWords.page.caption(saved.bank, recipeWords.page.formats[saved.recipe.file.format])" data-testid="spending-recipe" />
      </li>
    </ul>
    <div class="px-4 pt-2 pb-4 sm:px-5">
      <UButton :label="words.recipes.add" icon="i-lucide-plus" color="neutral" variant="outline" size="sm" :to="newRecipeLink(false)" data-testid="spending-recipe-add" />
    </div>
  </AppCard>
</template>
