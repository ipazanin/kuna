<script setup lang="ts">
import CategoriesCard from '../../categories/presentation/CategoriesCard.vue'
import LabelsCard from '../../labels/presentation/LabelsCard.vue'
import { SORTING_TABS } from '../../overview/presentation/spendingLinks'
import { words as screenWords } from '../../screenWords'
import RulesCard from '../../statements/presentation/RulesCard.vue'
import { useSpendingBooks } from '../../workbook/application/spendingStore'
import ItemsMoveNotice from '../../workbook/presentation/ItemsMoveNotice.vue'
import PageHeader from '../../../../shared/ui/PageHeader.vue'
import PageTabs from '../../../../shared/ui/PageTabs.vue'
import ScreenSkeleton from '../../../../shared/ui/ScreenSkeleton.vue'
import { words } from './words'

const TABS = [
  { value: SORTING_TABS.categories, label: words.tabs.categories, icon: 'i-lucide-folder-tree' },
  { value: SORTING_TABS.labels, label: words.tabs.labels, icon: 'i-lucide-tag' },
  { value: SORTING_TABS.rules, label: words.tabs.rules, icon: 'i-lucide-list-ordered' },
]

const { state } = useSpendingBooks()
</script>

<template>
  <section class="flex max-w-measure flex-col gap-6">
    <PageHeader :title="screenWords.sorting" :description="words.description" />
    <ItemsMoveNotice />
    <ScreenSkeleton v-if="state.workbook === null && state.status !== 'error'" :heading="false" :cards="1" data-testid="spending-sorting-loading" />
    <PageTabs v-else-if="state.workbook !== null" :tabs="TABS" :label="words.tabs.label">
      <template #[SORTING_TABS.categories]>
        <CategoriesCard />
      </template>
      <template #[SORTING_TABS.labels]>
        <LabelsCard />
      </template>
      <template #[SORTING_TABS.rules]>
        <RulesCard />
      </template>
    </PageTabs>
  </section>
</template>
