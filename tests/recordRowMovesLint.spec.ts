import { join } from 'node:path'
import { ESLint } from 'eslint'
import { describe, expect, it } from 'vitest'

import { kunaConfig } from '../eslint.config.js'
import baseline from '../scripts/lint-baseline.json'

describe('the lint rule that keeps move buttons out of a RecordRow', { timeout: 120_000 }, () => {
  const root = join(import.meta.dirname, '..')
  const eslint = new ESLint({ cwd: root, overrideConfigFile: true, overrideConfig: kunaConfig(baseline) })
  const rulesBroken = async (template: string) => {
    const [result] = await eslint.lintText(`<template>\n  ${template}\n</template>\n`, { filePath: join(root, 'src/apps/planted/presentation/PlantedRows.vue') })
    return (result?.messages ?? []).flatMap((message) => (message.ruleId === null ? [] : [message.ruleId]))
  }

  it('refuses MoveButtons inside a RecordRow, directly or deeper', async () => {
    expect(await rulesBroken('<RecordRow as="li" :to="a"><MoveButtons up-label="u" down-label="d" :first="f" :last="l" /></RecordRow>')).toContain('kuna/record-row-moves')
    expect(await rulesBroken('<record-row as="li" :to="a"><div><move-buttons up-label="u" down-label="d" :first="f" :last="l" /></div></record-row>')).toContain('kuna/record-row-moves')
  })

  it('leaves MoveButtons in a ListRow and a RecordRow without them alone', async () => {
    const listRow = '<ListRow title="t" :page="a"><template #trailing><MoveButtons up-label="u" down-label="d" :first="f" :last="l" /></template></ListRow>'
    expect(await rulesBroken(listRow)).not.toContain('kuna/record-row-moves')
    expect(await rulesBroken('<RecordRow as="li" :to="a"><span>b</span></RecordRow>')).not.toContain('kuna/record-row-moves')
  })
})
