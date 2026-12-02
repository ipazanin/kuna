<script setup lang="ts">
import { computed, ref } from 'vue'

import { ruleCounts } from '../../../../shared/categorising/domain/rulesFiling'
import AppCard from '../../../../shared/ui/AppCard.vue'
import { recordsOf } from '../../../../shared/storage/domain/recordsRead'
import ShareFillDialog from '../../owner-share/presentation/ShareFillDialog.vue'
import { useWorkbook } from '../../workbook/application/workbookStore'
import type { CategoryRecord } from '../../workbook/domain/categoriesReading'
import { ruleTargetsOf } from '../../rules/domain/ruleTargets'
import { categoryLink, newCategoryLink, rulesIntoCategoryLink } from '../../sorting/presentation/sortingLinks'
import CategoriesEditor from './CategoriesEditor.vue'
import CategoryMoveDialog from './CategoryMoveDialog.vue'
import { useCategoryBooks } from './useCategoryBooks'
import { words } from './words'

const { state } = useWorkbook()
const books = useCategoryBooks()
const { writes, filling, fillOpen } = books
const rulesInto = computed(() => ruleCounts(state.workbook?.rules ?? [], ruleTargetsOf))

const moved = ref<CategoryRecord | null>(null)
const moveOpen = ref(false)

function moveAndDelete(slug: string): void {
  moved.value = recordsOf(books.records.value).find((category) => category.slug === slug) ?? null
  moveOpen.value = moved.value !== null
}
</script>

<template>
  <AppCard :title="words.categories.title" data-testid="company-categories">
    <template #subtitle>{{ books.classes.length > 0 ? `${words.categories.subtitle} ${words.categories.classesNote}` : words.categories.subtitle }}</template>
    <CategoriesEditor
      :records="books.records.value"
      :uses="books.uses.value"
      :roles="books.roles"
      :classes="books.classes"
      :class-help="books.classHelp"
      :shares="books.shares.value"
      :saving="writes.saving('save')"
      :refused="writes.refused.value"
      :rule-counts="rulesInto"
      :rules-link="rulesIntoCategoryLink"
      :page-link="categoryLink"
      :add-link="newCategoryLink()"
      @save="books.save"
      @move-and-delete="moveAndDelete"
    />
  </AppCard>
  <CategoryMoveDialog v-model:open="moveOpen" :category="moved" :uses="books.uses.value" :kept="books.keptAfterMove.value" />
  <ShareFillDialog v-if="filling" v-model:open="fillOpen" :fills="filling.fills" @answer="books.answerFill" />
</template>
