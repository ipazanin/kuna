// @vitest-environment jsdom
import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { afterEach, describe, expect, it } from 'vitest'

import { keepMailReadAt, keptMailReadAt } from '../src/apps/company/mail/infrastructure/mailReadTimeCache'
import { forgetKeptForEveryFile } from '../src/apps/company/workbook/infrastructure/keptPerFile'
import { removeAppData } from '../src/shared/storage/application/appData'
import type { DataRemovalPorts } from '../src/shared/storage/application/appData'

const READ_AT = '2026-10-06T07:02:00.000Z'

const PORTS: DataRemovalPorts = {
  dropFile: async () => true,
  trashBackups: async () => {},
  syncsOver: async () => {},
  syncing: () => false,
  beside: null,
  forgetOnThisDevice: () => {},
  forgetKeptHere: () => forgetKeptForEveryFile(),
}

afterEach(async () => {
  await forgetKeptForEveryFile()
})

describe('what this browser keeps for a Company file beside its books', () => {
  it('keeps when the statement mail was read for each file apart', async () => {
    await keepMailReadAt('file-1', READ_AT)

    expect(await keptMailReadAt('file-1')).toBe(READ_AT)
    expect(await keptMailReadAt('file-2')).toBeNull()
  })

  it('goes with a removal of the file, and so does what an earlier file left', async () => {
    await keepMailReadAt('file-1', READ_AT)
    await keepMailReadAt('file-2', READ_AT)

    const report = await removeAppData(PORTS, { source: 'drive', id: 'file-1', name: 'kuna-company.json' }, ['browser-copy'])

    expect(report.steps.map(({ step, outcome }) => [step, outcome.kind])).toEqual([
      ['browser-copy', 'done'],
      ['kept-here', 'done'],
    ])
    expect(await Dexie.getDatabaseNames()).toEqual([])
  })
})
