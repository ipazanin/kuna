import { join } from 'node:path'
import { ESLint } from 'eslint'
import { describe, expect, it } from 'vitest'

import { kunaConfig } from '../eslint.config.js'
import baseline from '../scripts/lint-baseline.json'

describe('the lint rule that keeps page header actions at the default size', { timeout: 120_000 }, () => {
  const root = join(import.meta.dirname, '..')
  const eslint = new ESLint({ cwd: root, overrideConfigFile: true, overrideConfig: kunaConfig(baseline) })
  const rulesBroken = async (template: string) => {
    const [result] = await eslint.lintText(`<template>\n  ${template}\n</template>\n`, { filePath: join(root, 'src/apps/planted/presentation/PlantedScreen.vue') })
    return (result?.messages ?? []).flatMap((message) => (message.ruleId === null ? [] : [message.ruleId]))
  }

  it('refuses a size on an action of a page header, written or bound', async () => {
    expect(await rulesBroken('<PageHeader title="t"><template #actions><UButton label="a" size="sm" /></template></PageHeader>')).toContain('kuna/page-header-actions')
    expect(await rulesBroken('<page-header title="t"><template #actions><div><u-button label="a" :size="s" /></div></template></page-header>')).toContain('kuna/page-header-actions')
  })

  it('refuses a size on an action a DetailsPage hands to its header', async () => {
    expect(await rulesBroken('<DetailsPage title="t"><template #actions><UButton label="a" size="sm" /></template></DetailsPage>')).toContain('kuna/page-header-actions')
  })

  it("leaves a sized button outside a page header's actions and an action without a size alone", async () => {
    const cardInPage = '<DetailsPage title="t"><template v-if="a"><AppCard title="c"><template #actions><UButton label="a" size="sm" /></template></AppCard></template></DetailsPage>'
    expect(await rulesBroken(cardInPage)).not.toContain('kuna/page-header-actions')
    expect(await rulesBroken('<PageHeader title="t"><template #actions><UButton label="a" /></template></PageHeader>')).not.toContain('kuna/page-header-actions')
    expect(await rulesBroken('<AppCard title="t"><template #actions><UButton label="a" size="sm" /></template></AppCard>')).not.toContain('kuna/page-header-actions')
  })
})
