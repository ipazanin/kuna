import { join } from 'node:path'
import { ESLint } from 'eslint'
import { describe, expect, it } from 'vitest'

import { kunaConfig } from '../eslint.config.js'
import baseline from '../scripts/lint-baseline.json'

describe('the lint rule that calls a record factory only inside refusalOr', { timeout: 120_000 }, () => {
  const root = join(import.meta.dirname, '..')
  const eslint = new ESLint({ cwd: root, overrideConfigFile: true, overrideConfig: kunaConfig(baseline) })
  const rulesBroken = async (file: string, source: string) => {
    const [result] = await eslint.lintText(source, { filePath: join(root, file) })
    return (result?.messages ?? []).flatMap((message) => (message.ruleId === null ? [] : [message.ruleId]))
  }
  const writes = 'src/apps/company/planted/application/plantedWrites.ts'
  const imports = "import { refusalOr } from '../../../../shared/storage/domain/storedFields'\nimport { clientOfFields } from '../../workbook/domain/clientsReading'\n"

  it("refuses an editor's maker from a reading module, and a codec's make, called outside refusalOr", async () => {
    expect(await rulesBroken(writes, `${imports}\nexport const planted = (fields: never) => [refusalOr, clientOfFields(fields)]\n`)).toContain('kuna/record-factories')
    expect(await rulesBroken(writes, 'export const planted = (codec: { make: (fields: never, id: null) => string }, fields: never) => codec.make(fields, null)\n')).toContain('kuna/record-factories')
    expect(
      await rulesBroken(
        'src/apps/company/planted/presentation/PlantedScreen.vue',
        `<script setup lang="ts">\n${imports}\nconst made = clientOfFields({})\nvoid refusalOr\nvoid made\n</script>\n\n<template>\n  <div />\n</template>\n`,
      ),
    ).toContain('kuna/record-factories')
  })

  it('lets a factory run inside refusalOr, and leaves a local maker of the same shape alone', async () => {
    expect(await rulesBroken(writes, `${imports}\nexport const planted = (fields: never) => refusalOr<unknown, unknown>(() => clientOfFields(fields))\n`)).not.toContain('kuna/record-factories')
    expect(
      await rulesBroken(
        writes,
        "import { refusalOr } from '../../../../shared/storage/domain/storedFields'\n\nexport const planted = (codec: { make: (fields: never, id: null) => string }, fields: never) => refusalOr<string, unknown>(() => codec.make(fields, null))\n",
      ),
    ).not.toContain('kuna/record-factories')
    expect(await rulesBroken(writes, 'const sumOfFields = (fields: readonly number[]) => fields.length\n\nexport const planted = sumOfFields([1, 2])\n')).not.toContain('kuna/record-factories')
  })
})
