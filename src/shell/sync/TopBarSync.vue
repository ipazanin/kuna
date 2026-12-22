<script setup lang="ts">
import { computed } from 'vue'

import { TOP_BAR_SYNC_WORDS_FROM, useWindowWidth } from '../../shared/layout/viewport'
import { writesInFlight } from '../../shared/storage/application/writesInFlight'
import SyncStatus from '../../shared/sync/presentation/SyncStatus.vue'
import { usePageSync } from '../../shared/sync/presentation/pageSync'
import { useBrowserExports } from './browserExports'
import ExportsButton from './ExportsButton.vue'

/**
 * The top bar's control: the sync for the files on Drive, with a dot while a file kept in this browser is due for an export,
 * or the export of each file kept in this browser while none is on Drive, beside the sync while such a file's mail is read.
 * In the top bar the export beside the sync shows its icon alone, so the screen's name keeps its room.
 * In the top bar, two or more such files share one Export button that opens each file's export, so the screen's name keeps its room.
 * On a phone beside the chat button the exports go into the menu, and the chat button takes their place beside the sync.
 * Below 400 px the sync beside an export, or beside the chat button that took the export's place, shows its icon alone.
 * Nothing shows while no app has a file chosen.
 */
const props = withDefaults(
  defineProps<{
    /** The narrow top-bar form. */
    compact?: boolean
    /** On the icon sidebar: the icon alone, with its name as a tooltip. */
    rail?: boolean
    /** Whether the exports show here. On a phone beside the chat button they show in the menu instead. */
    exports?: boolean
  }>(),
  { compact: false, rail: false, exports: true },
)

const sync = usePageSync()
const windowWidth = useWindowWidth()
const { files, reminder } = useBrowserExports()

const exportsHere = computed(() => props.exports && files.value.length > 0)
const syncIconOnly = computed(() => files.value.length > 0 && props.compact && !props.rail && windowWidth.value < TOP_BAR_SYNC_WORDS_FROM)
</script>

<template>
  <div v-if="exportsHere || sync.syncs.value" class="flex" :class="rail ? 'flex-col items-center gap-2' : compact ? 'items-center justify-end gap-2' : 'flex-col gap-3'">
    <ExportsButton v-if="exportsHere && compact && !rail && files.length > 1" :icon-only="sync.syncs.value" />
    <template v-else-if="exportsHere">
      <component :is="group.exportControl" v-for="group in files" :key="group.app" :compact="compact" :rail="rail" :icon-only="compact && !rail && sync.syncs.value" />
    </template>
    <!-- In the sidebar the sync below the exports is a block of its own, as the sidebar's other blocks are. -->
    <div v-if="sync.syncs.value" :class="{ 'border-t border-default pt-3': exportsHere && !compact }">
      <SyncStatus
        :control="sync.control.value"
        :run="sync.run.value"
        :compact="compact"
        :rail="rail"
        :icon-only="syncIconOnly"
        :export-reminder="files.length === 0 ? reminder : null"
        :saving="writesInFlight > 0"
        @sync="sync.sync"
        @allow="sync.allowAccess"
      />
    </div>
  </div>
</template>
