import type { SyncRun } from '../application/syncRun'
import { words } from './words'

/** The step list's button says Sync until a run exists on the page, and Sync again after it. */
export function syncButtonLabel(run: SyncRun | null): string {
  return run === null ? words.sync : words.steps.again
}
