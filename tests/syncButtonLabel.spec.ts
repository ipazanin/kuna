import { describe, expect, it } from 'vitest'

import { startedRun } from '../src/shared/sync/application/syncRun'
import { syncButtonLabel } from '../src/shared/sync/presentation/syncButtonLabel'
import { words } from '../src/shared/sync/presentation/words'

describe('the step list button label', () => {
  it('says Sync before any run exists on the page', () => {
    expect(syncButtonLabel(null)).toBe(words.sync)
  })

  it('says Sync again once a run exists', () => {
    const run = startedRun([{ app: 'company', name: 'Company', steps: [] }], '2026-10-26T07:00:00.000Z')
    expect(syncButtonLabel(run)).toBe(words.steps.again)
  })
})
