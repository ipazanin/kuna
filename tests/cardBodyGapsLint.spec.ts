import { join } from 'node:path'
import { ESLint } from 'eslint'
import { describe, expect, it } from 'vitest'

import { kunaConfig } from '../eslint.config.js'
import baseline from '../scripts/lint-baseline.json'

describe('the lint rule that leaves the gap above a card body to AppCard', { timeout: 120_000 }, () => {
  const root = join(import.meta.dirname, '..')
  const eslint = new ESLint({ cwd: root, overrideConfigFile: true, overrideConfig: kunaConfig(baseline) })
  const rulesBroken = async (template: string) => {
    const [result] = await eslint.lintText(`<template>\n  ${template}\n</template>\n`, { filePath: join(root, 'src/apps/planted/presentation/PlantedCard.vue') })
    return (result?.messages ?? []).flatMap((message) => (message.ruleId === null ? [] : [message.ruleId]))
  }

  it('refuses a top padding or margin on the element a titled card body opens with', async () => {
    expect(await rulesBroken('<AppCard title="a"><FactGrid class="px-4 pt-3 pb-4 sm:px-5" /></AppCard>')).toContain('kuna/card-body-gaps')
    expect(await rulesBroken('<AppCard title="a"><ul class="flex flex-col py-2" /></AppCard>')).toContain('kuna/card-body-gaps')
    expect(await rulesBroken('<AppCard title="a"><FigureTable class="mt-2 px-1 sm:px-2" /></AppCard>')).toContain('kuna/card-body-gaps')
    expect(await rulesBroken('<AppCard title="a"><ul class="grid gap-2 px-4 pb-4 sm:p-5" /></AppCard>')).toContain('kuna/card-body-gaps')
    expect(await rulesBroken(`<AppCard title="a"><div :class="['px-4', wide ? 'pt-4' : 'pb-2']" /></AppCard>`)).toContain('kuna/card-body-gaps')
  })

  it('refuses it on a card with a header slot, through a v-if chain, a plain template and the default slot', async () => {
    expect(await rulesBroken('<AppCard><template #header><p>a</p></template><div class="pt-3" /></AppCard>')).toContain('kuna/card-body-gaps')
    expect(await rulesBroken('<AppCard title="a"><EmptyState v-if="none" line /><ul v-else class="py-2" /></AppCard>')).toContain('kuna/card-body-gaps')
    expect(await rulesBroken('<AppCard title="a"><template v-if="ready"><div class="pt-1" /></template></AppCard>')).toContain('kuna/card-body-gaps')
    expect(await rulesBroken('<AppCard title="a"><template #default><div class="pt-1" /></template></AppCard>')).toContain('kuna/card-body-gaps')
  })

  it('refuses it on what follows a notice that may show nothing', async () => {
    expect(await rulesBroken('<AppCard title="a"><NoteLine v-if="problems" class="px-4 pb-3" /><FactGrid class="px-4 pt-3 pb-4" /></AppCard>')).toContain('kuna/card-body-gaps')
  })

  it('leaves a bare card, a later sibling, a deeper element and sides or bottoms alone', async () => {
    expect(await rulesBroken('<AppCard><div class="p-4" /></AppCard>')).not.toContain('kuna/card-body-gaps')
    expect(await rulesBroken('<AppCard title="a"><div class="px-4" /><div class="pt-3" /></AppCard>')).not.toContain('kuna/card-body-gaps')
    expect(await rulesBroken('<AppCard title="a"><EmptyState v-if="none" line /><ul v-else class="pb-2" /><div class="pt-3" /></AppCard>')).not.toContain('kuna/card-body-gaps')
    expect(await rulesBroken('<AppCard title="a"><div class="px-4"><p class="mt-2">b</p></div></AppCard>')).not.toContain('kuna/card-body-gaps')
    expect(await rulesBroken('<AppCard title="a"><template #actions><UButton class="mt-1" /></template><div class="px-4 pb-4 sm:px-5 sm:pb-5" /></AppCard>')).not.toContain('kuna/card-body-gaps')
    expect(await rulesBroken('<AppCard title="a"><div class="mx-4 mb-4 pt-0" /></AppCard>')).not.toContain('kuna/card-body-gaps')
  })
})
