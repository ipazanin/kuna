<script setup lang="ts">
import { computed } from 'vue'
import UButton from '@nuxt/ui/components/Button.vue'

import AppCard from '../../../../shared/ui/AppCard.vue'
import { NO_RECORDS, recordsOf } from '../../../../shared/storage/domain/recordsRead'
import ProblemList from '../../workbook-files/presentation/ProblemList.vue'
import { installedPack, shownPack } from '../../packs/packContribution'
import { useBookedWorkbook } from '../../transactions/application/useBookedWorkbook'
import { useWorkbook } from '../../workbook/application/workbookStore'
import { useRecordWrites } from '../../../../shared/storage/presentation/useRecordWrites'
import { removeSettings } from '../application/settingWrites'
import { unreadSettingKeys } from '../domain/settings'
import GeneralSettingsForm from './GeneralSettingsForm.vue'
import { plural } from '../../../../shared/text/translation'
import { words } from './words'
import { useSettingsSave } from './useSettingsSave'
import EmptyState from '../../../../shared/ui/EmptyState.vue'
import { words as bookWords } from '../../workbook/application/words'
import { SETTING_RECORDS } from '../../workbook/domain/coreKinds'
import { keyOfRecordId } from '../../../../shared/storage/domain/recordId'

const { state } = useWorkbook()
const { settings, facts: packFacts, saving: savingSettings, refused, saveGeneral } = useSettingsSave()
const pack = computed(() => shownPack(settings.value))
const writes = useRecordWrites(useWorkbook())

/** The reader's problems and the splits the figures leave out, such as one of a row an asset claims. */
const booked = useBookedWorkbook()
const problems = computed(() => booked.value?.problems ?? [])

const settingRecords = computed(() => state.records?.settings ?? NO_RECORDS)
/** The keys the settings tab holds that no setting reads and that are not retired, with how many rows hold each. */
const unreadKeys = computed(() => unreadSettingKeys(recordsOf(settingRecords.value), installedPack().workbook?.settings ?? null))

/** The key a settings problem names its row by. */
function keyOf(problem: (typeof problems.value)[number]): string {
  return problem.id === null ? '' : keyOfRecordId(SETTING_RECORDS, problem.id)
}

function removeKey(key: string): void {
  void writes.write(words.problems.removed, (unit) => removeSettings(unit, settingRecords.value, [key]), {
    description: words.problems.removedNote(key),
    failedTitle: words.problems.notRemoved,
    key: `delete-${key}`,
  })
}
</script>

<template>
  <div v-if="state.workbook" class="flex flex-col gap-6">
    <GeneralSettingsForm :settings="settings" :facts="packFacts" :saving="savingSettings" :refused="refused" @save="saveGeneral" />
    <component :is="card" v-for="(card, index) in pack.settingsCards" :key="index" />
    <AppCard
      :title="words.problems.title"
      :subtitle="problems.length > 0 ? words.problems.subtitle : undefined"
      collapse-id="settings.problems"
      :start-collapsed="problems.length === 0"
      :reveal="problems.length > 0"
      :summary="problems.length > 0 ? plural(words.problems.count(problems.length), problems.length) : words.problems.none"
    >
      <div v-if="problems.length > 0" class="px-4 pt-3 pb-4 sm:px-5 sm:pb-5">
        <ProblemList :problems="problems" :worded="bookWords.bookProblem">
          <template #action="{ problem }">
            <UButton
              v-if="problem.tab === 'settings' && unreadKeys.get(keyOf(problem)) === 1"
              :label="words.problems.removeKey"
              icon="i-lucide-trash-2"
              color="neutral"
              variant="ghost"
              size="sm"
              class="self-start sm:self-auto"
              :loading="writes.saving(`delete-${keyOf(problem)}`)"
              :disabled="writes.busy.value || writes.refused.value"
              :aria-label="words.problems.removeKeyNamed(keyOf(problem))"
              data-testid="remove-setting"
              @click="removeKey(keyOf(problem))"
            />
            <p v-else-if="problem.tab === 'settings' && (unreadKeys.get(keyOf(problem)) ?? 0) > 1" class="type-caption sm:max-w-56" data-testid="setting-on-rows">
              {{ plural(words.problems.onRows(unreadKeys.get(keyOf(problem)) ?? 0), unreadKeys.get(keyOf(problem)) ?? 0) }}
            </p>
          </template>
        </ProblemList>
      </div>
      <EmptyState v-else line :title="words.problems.allRead" />
    </AppCard>
  </div>
</template>
