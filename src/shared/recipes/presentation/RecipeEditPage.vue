<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import type { RouteLocationRaw } from 'vue-router'
import UButton from '@nuxt/ui/components/Button.vue'

import { NO_RECIPE_ERRORS } from './recipeErrors'
import type { RecipeErrors } from './recipeErrors'
import TableRecipeEditor from './TableRecipeEditor.vue'
import { words } from './words'
import type { TableRecipeDraft, TableRecipeFields } from '../domain/tableRecipeDraft'
import type { DetailsState } from '../../ui/DetailsPage.vue'
import EditPage from '../../ui/EditPage.vue'
import NoteLine from '../../ui/NoteLine.vue'
import { useTried } from '../../ui/useTried'

/** What the recipe page types: the recipe's columns and kinds, its bank and its currency. */
export interface RecipeForm {
  draft: TableRecipeDraft
  bank: string
  currency: string
}

/**
 * The page that adds a table recipe or edits one the app keeps, with Delete for a kept one. The app holds the form, null until it
 * has filled it, words what it still lacks as `errors`, which show once Save is tried, and writes it on `save`. Once a write is
 * done it calls `leave` or `leaveTo`.
 */
const props = withDefaults(
  defineProps<{
    back: { readonly to: RouteLocationRaw; readonly label: string }
    state: DetailsState
    title: string
    description?: string
    missing: { readonly title: string; readonly line: string; readonly description?: string; readonly icon: string }
    /** Whether the page adds a recipe, which has no Delete yet. */
    adding: boolean
    fields: TableRecipeFields
    fieldLabels: Readonly<Record<string, string>>
    kindLabels: Readonly<Record<string, string>>
    /** The header row of the file Import holds, or null to type the columns. */
    columns: readonly string[] | null
    banks: readonly string[]
    /** What the recipe still lacks, in the app's words, by where it sits. */
    errors: RecipeErrors
    /** Whether a field holds a change not saved yet. */
    changed: boolean
    saving: boolean
    deleting: boolean
    /** The app takes no changes now. */
    changesRefused: boolean
    /** Whether a column may name each row's currency, so the currency may be left to it. */
    rowCurrencies?: boolean
  }>(),
  { description: '', rowCurrencies: true },
)
const form = defineModel<RecipeForm | null>('form', { required: true })

const emit = defineEmits<{ save: []; delete: [] }>()

const page = useTemplateRef('page')
const { tried, markTried } = useTried()

const shown = computed(() => (tried.value ? props.errors : NO_RECIPE_ERRORS))
const fine = computed(() => props.errors.across === null && Object.keys(props.errors.fields).length === 0 && Object.keys(props.errors.kinds).length === 0)

function save(): void {
  markTried()
  if (fine.value) emit('save')
}

defineExpose({
  leave: (fallback: RouteLocationRaw): void => page.value?.leave(fallback),
  leaveTo: (list: RouteLocationRaw): void => page.value?.leaveTo(list),
})
</script>

<template>
  <EditPage
    ref="page"
    :back="back"
    :state="state"
    :title="title"
    :description="description"
    :missing="missing"
    form-id="recipe-form"
    :changed="changed"
    :adding="adding"
    :loading="saving"
    :disabled="saving || deleting || changesRefused"
    test-id="recipe"
    class="max-w-measure"
    data-testid="recipe-edit-page"
    @save="save"
  >
    <div v-if="form !== null" class="flex flex-col gap-4" data-testid="recipe-form">
      <TableRecipeEditor
        v-model="form.draft"
        v-model:bank="form.bank"
        v-model:currency="form.currency"
        :fields="fields"
        :field-labels="fieldLabels"
        :kind-labels="kindLabels"
        :columns="columns"
        :banks="banks"
        :errors="shown"
        :row-currencies="rowCurrencies"
      />
      <NoteLine v-if="shown.across !== null" tone="warning" size="body" data-testid="recipe-problem">{{ shown.across }}</NoteLine>
    </div>
    <template #start>
      <UButton
        v-if="!adding"
        :label="words.page.delete"
        icon="i-lucide-trash-2"
        color="error"
        variant="ghost"
        :loading="deleting"
        :disabled="saving || deleting || changesRefused"
        data-testid="recipe-delete"
        @click="emit('delete')"
      />
    </template>
  </EditPage>
</template>
