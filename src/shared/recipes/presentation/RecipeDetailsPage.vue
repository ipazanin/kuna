<script setup lang="ts">
import { computed } from 'vue'
import type { RouteLocationRaw } from 'vue-router'
import UButton from '@nuxt/ui/components/Button.vue'

import { recipeLines } from '../application/recipeInWords'
import type { RecipeNames } from '../application/recipeInWords'
import { words } from './words'
import type { SavedRecipe } from '../domain/savedRecipe'
import type { TableRecipeFields } from '../domain/tableRecipeDraft'
import AppCard from '../../ui/AppCard.vue'
import DetailsPage from '../../ui/DetailsPage.vue'
import type { DetailsState } from '../../ui/DetailsPage.vue'
import FactGrid from '../../ui/FactGrid.vue'
import type { Fact } from '../../ui/FactGrid.vue'

/**
 * One saved recipe by its name: the facts the app gives of it, such as its bank and currency, and how it reads a file, a line per
 * field it reads and per kind of row. Edit opens its edit page, and the `actions` slot adds the app's own beside it.
 */
const props = defineProps<{
  back: { readonly to: RouteLocationRaw; readonly label: string }
  state: DetailsState
  missing: { readonly title: string; readonly line: string; readonly description?: string; readonly icon: string }
  recipe: SavedRecipe | null
  description: string
  facts: readonly Fact[]
  fields: TableRecipeFields
  names: RecipeNames
  /** The recipe's edit page, or null for one the editor cannot hold. */
  editTo: RouteLocationRaw | null
}>()

const lines = computed(() => (props.recipe === null ? [] : recipeLines(props.recipe, props.fields, props.names)))
</script>

<template>
  <DetailsPage :back="back" :state="state" :title="recipe?.recipe.name ?? ''" :description="description" :missing="missing" class="max-w-measure">
    <template v-if="editTo !== null || $slots.actions" #actions>
      <UButton v-if="editTo !== null" :to="editTo" :label="words.page.edit" icon="i-lucide-pencil" color="neutral" variant="outline" data-testid="recipe-page-edit" />
      <slot name="actions" />
    </template>
    <template v-if="recipe !== null">
      <AppCard :title="words.page.details" data-testid="recipe-details">
        <FactGrid :facts="facts" text class="px-4 pt-3 pb-4 sm:px-5" />
      </AppCard>
      <AppCard :title="words.page.reads" :subtitle="words.kindsHelp" data-testid="recipe-reads">
        <ol class="flex flex-col gap-2 px-4 pt-3 pb-4 sm:px-5">
          <li v-for="line in lines" :key="line" class="break-words type-body" data-testid="recipe-reads-line">{{ line }}</li>
        </ol>
      </AppCard>
    </template>
  </DetailsPage>
</template>
