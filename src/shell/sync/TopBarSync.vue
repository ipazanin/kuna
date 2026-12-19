<script setup lang="ts">
import { computed } from 'vue'
import UButton from '@nuxt/ui/components/Button.vue'
import UPopover from '@nuxt/ui/components/Popover.vue'

import { TOP_BAR_SYNC_WORDS_FROM, useWindowWidth } from '../../shared/layout/viewport'
import { exportReminderDue } from '../../shared/storage/domain/exportReminder'
import { writesInFlight } from '../../shared/storage/application/writesInFlight'
import { words as storageWords } from '../../shared/storage/presentation/words'
import SyncStatus from '../../shared/sync/presentation/SyncStatus.vue'
import { usePageSync } from '../../shared/sync/presentation/pageSync'
import { listInWords } from '../../shared/text/listInWords'
import { listed } from '../../shared/text/translation'
import { words } from '../ui/words'

/**
 * The top bar's control: the sync for the files on Drive, with a dot while a file kept in this browser is due for an export,
 * or the export of each file kept in this browser while none is on Drive, beside the sync while such a file's mail is read.
 * In the top bar the export beside the sync shows its icon alone, so the screen's name keeps its room.
 * In the top bar, two or more such files share one Export button that opens each file's export, so the screen's name keeps its room.
 * In the top bar of a narrow phone the sync beside an export shows its icon alone too, for the same reason. Without an export beside it, the sync keeps its words.
 * Nothing shows while no app has a file chosen.
 */
const props = withDefaults(
  defineProps<{
    /** The narrow top-bar form. */
    compact?: boolean
    /** On the icon sidebar: the icon alone, with its name as a tooltip. */
    rail?: boolean
  }>(),
  { compact: false, rail: false },
)

const sync = usePageSync()
const windowWidth = useWindowWidth()

const onDrive = computed(() => sync.groups.some((group) => group.store.state.choice?.source === 'drive'))
const inBrowser = computed(() => sync.groups.filter((group) => group.store.state.choice?.source === 'browser'))
/** Each file kept in this browser shows its export while no file is on Drive, whose sync's dot stands for it instead. */
const exports = computed(() => !onDrive.value && inBrowser.value.length > 0)
const syncIconOnly = computed(() => exports.value && props.compact && !props.rail && windowWidth.value < TOP_BAR_SYNC_WORDS_FROM)
const exportReminder = computed(() => {
  const due = inBrowser.value.filter((group) => exportReminderDue(group.store.state.snapshot?.meta.unexportedSince ?? null, new Date()))
  return due.length === 0 ? null : listed(words.unexported(due.length, listInWords(due.map((group) => group.name))), due.length)
})
</script>

<template>
  <div v-if="exports || sync.syncs.value" class="flex" :class="rail ? 'flex-col items-center gap-2' : compact ? 'items-center justify-end gap-2' : 'flex-col gap-3'">
    <UPopover v-if="exports && compact && !rail && inBrowser.length > 1" :content="{ align: 'end', collisionPadding: 12 }">
      <UButton
        icon="i-lucide-download"
        :label="sync.syncs.value ? '' : storageWords.localFile.export"
        :aria-label="[storageWords.localFile.export, exportReminder].filter(Boolean).join('. ')"
        color="neutral"
        variant="outline"
        size="sm"
        class="top-bar-action"
        :class="{ 'has-reminder': exportReminder }"
        data-testid="top-bar-exports"
      />
      <template #content>
        <div class="flex w-72 flex-col gap-3 p-3" data-testid="top-bar-exports-list">
          <component :is="group.exportControl" v-for="group in inBrowser" :key="group.app" :name="group.name" />
        </div>
      </template>
    </UPopover>
    <template v-else-if="exports">
      <component :is="group.exportControl" v-for="group in inBrowser" :key="group.app" :compact="compact" :rail="rail" :icon-only="compact && !rail && sync.syncs.value" />
    </template>
    <!-- In the sidebar the sync below the exports is a block of its own, as the sidebar's other blocks are. -->
    <div v-if="sync.syncs.value" :class="{ 'border-t border-default pt-3': exports && !compact }">
      <SyncStatus
        :control="sync.control.value"
        :run="sync.run.value"
        :compact="compact"
        :rail="rail"
        :icon-only="syncIconOnly"
        :export-reminder="onDrive ? exportReminder : null"
        :saving="writesInFlight > 0"
        @sync="sync.sync"
        @allow="sync.allowAccess"
      />
    </div>
  </div>
</template>
