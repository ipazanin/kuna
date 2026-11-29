<script setup lang="ts">
import PageHeader from '../../../../shared/ui/PageHeader.vue'
import PageTabs from '../../../../shared/ui/PageTabs.vue'
import ScreenSkeleton from '../../../../shared/ui/ScreenSkeleton.vue'
import CategoriesCard from '../../categories/presentation/CategoriesCard.vue'
import CategoriesToSortCard from '../../categories/presentation/CategoriesToSortCard.vue'
import LabelsCard from '../../labels/presentation/LabelsCard.vue'
import RulesSection from '../../rules/presentation/RulesSection.vue'
import { useWorkbook } from '../../workbook/application/workbookStore'
import ItemsMoveNotice from '../../workbook/presentation/ItemsMoveNotice.vue'
import { SORTING_TABS } from './sortingLinks'
import { words } from './words'

/** Categories, with the categories to sort above them while something waits, then labels, then the rules with the rows no rule repeats, each on a tab. */
const TABS = [
  { value: SORTING_TABS.categories, label: words.tabs.categories, icon: 'i-lucide-folder-tree' },
  { value: SORTING_TABS.labels, label: words.tabs.labels, icon: 'i-lucide-tag' },
  { value: SORTING_TABS.rules, label: words.tabs.rules, icon: 'i-lucide-list-ordered' },
]

const { state } = useWorkbook()
</script>

<template>
  <section class="flex max-w-measure flex-col gap-6">
    <PageHeader :title="words.title" :description="words.description" />
    <ItemsMoveNotice />
    <ScreenSkeleton v-if="state.workbook === null && state.status === 'opening'" :heading="false" :cards="1" data-testid="company-sorting-loading" />
    <PageTabs v-else-if="state.workbook !== null" :tabs="TABS" :label="words.tabs.label">
      <template #[SORTING_TABS.categories]>
        <div class="flex flex-col gap-6">
          <CategoriesToSortCard />
          <CategoriesCard />
        </div>
      </template>
      <template #[SORTING_TABS.labels]>
        <LabelsCard />
      </template>
      <template #[SORTING_TABS.rules]>
        <RulesSection />
      </template>
    </PageTabs>
  </section>
</template>
