import { computed } from 'vue'
import type { ComputedRef } from 'vue'

import { exportReminderDue } from '../../shared/storage/domain/exportReminder'
import { usePageSync } from '../../shared/sync/presentation/pageSync'
import type { PageSyncGroup } from '../../shared/sync/presentation/pageSync'
import { listInWords } from '../../shared/text/listInWords'
import { listed } from '../../shared/text/translation'
import { words } from '../ui/words'

export interface BrowserExports {
  /** Each file kept in this browser whose export shows. None shows while some file is on Drive, whose sync's dot stands for them instead. */
  readonly files: ComputedRef<readonly PageSyncGroup[]>
  /** What the reminder says of the files kept in this browser that are due for an export, or null while none is. */
  readonly reminder: ComputedRef<string | null>
}

export function useBrowserExports(): BrowserExports {
  const sync = usePageSync()
  const inBrowser = computed(() => sync.groups.filter((group) => group.store.state.choice?.source === 'browser'))
  const onDrive = computed(() => sync.groups.some((group) => group.store.state.choice?.source === 'drive'))
  return {
    files: computed(() => (onDrive.value ? [] : inBrowser.value)),
    reminder: computed(() => {
      const due = inBrowser.value.filter((group) => exportReminderDue(group.store.state.snapshot?.meta.unexportedSince ?? null, new Date()))
      return due.length === 0 ? null : listed(words.unexported(due.length, listInWords(due.map((group) => group.name))), due.length)
    }),
  }
}
