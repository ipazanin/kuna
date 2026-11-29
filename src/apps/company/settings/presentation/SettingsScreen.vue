<script setup lang="ts">
import { computed } from 'vue'

import PageHeader from '../../../../shared/ui/PageHeader.vue'
import PageTabs from '../../../../shared/ui/PageTabs.vue'
import type { PageTab } from '../../../../shared/ui/PageTabs.vue'
import { shownPack } from '../../packs/packContribution'
import { useWorkbook } from '../../workbook/application/workbookStore'
import { useSettings } from '../application/useSettings'
import AssistantSettingsTab from './AssistantSettingsTab.vue'
import DataSourceCard from './DataSourceCard.vue'
import GeneralSettingsTab from './GeneralSettingsTab.vue'
import { ASSISTANT_TAB, BOOKS_FILE_TAB } from './settingsTabs'
import type { SettingsTab } from './settingsTabs'
import { words } from './words'

/** The company's Settings at `#/company/settings`: the books' tabs with the pack's, the assistant's, and Books file, where the books are kept. */
const CORE_TABS: readonly SettingsTab[] = [{ value: 'general', label: words.tabNames.general, icon: 'i-lucide-sliders-horizontal', component: GeneralSettingsTab }]
const ASSISTANT: SettingsTab = { value: ASSISTANT_TAB, label: words.tabNames.assistant, icon: 'i-lucide-sparkles', component: AssistantSettingsTab }

const { state } = useWorkbook()
const settings = useSettings()

/** The books' tabs need books on screen, and Books file is there before any. Two tabs with one value would share a `?tab=` link, so they are refused. */
const bookTabs = computed(() => {
  const found = state.workbook === null ? [] : [...CORE_TABS, ...shownPack(settings.value).settingsTabs, ASSISTANT]
  const values = [...found.map((tab) => tab.value), BOOKS_FILE_TAB]
  const repeated = values.find((value, index) => values.indexOf(value) !== index)
  if (repeated !== undefined) {
    throw new Error(`Two tabs of Settings are called ${repeated}.`)
  }
  return found
})
const tabs = computed((): PageTab[] => [...bookTabs.value.map(({ label, value, icon }) => ({ label, value, icon })), { label: words.booksFile, value: BOOKS_FILE_TAB, icon: 'i-lucide-hard-drive' }])
</script>

<template>
  <section class="flex max-w-measure flex-col gap-6">
    <PageHeader :title="words.title" :description="words.description" />

    <PageTabs :tabs="tabs" :label="words.tabs" data-testid="settings-tabs">
      <template v-for="tab in bookTabs" :key="tab.value" #[tab.value]>
        <component :is="tab.component" />
      </template>

      <template #[BOOKS_FILE_TAB]>
        <DataSourceCard />
      </template>
    </PageTabs>
  </section>
</template>
