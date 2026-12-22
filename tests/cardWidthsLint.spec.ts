import { join } from 'node:path'
import { ESLint } from 'eslint'
import { describe, expect, it } from 'vitest'

import { kunaConfig } from '../eslint.config.js'
import baseline from '../scripts/lint-baseline.json'

describe('the lint rule that keeps a card of figures at the width of its row', { timeout: 120_000 }, () => {
  const root = join(import.meta.dirname, '..')
  const eslint = new ESLint({ cwd: root, overrideConfigFile: true, overrideConfig: kunaConfig(baseline) })
  const rulesBroken = async (template: string, file = 'src/apps/planted/presentation/PlantedCard.vue') => {
    const [result] = await eslint.lintText(`<template>\n  ${template}\n</template>\n`, { filePath: join(root, file) })
    return (result?.messages ?? []).flatMap((message) => (message.ruleId === null ? [] : [message.ruleId]))
  }

  it('refuses a max-w-* on an AppCard that holds a FigureTable, at any depth, variant or binding', async () => {
    expect(await rulesBroken('<AppCard title="a" class="max-w-2xl"><FigureTable /></AppCard>')).toContain('kuna/card-widths')
    expect(await rulesBroken('<AppCard title="a" class="sm:max-w-3xl"><div class="px-4"><FigureTable /></div></AppCard>')).toContain('kuna/card-widths')
    expect(await rulesBroken(`<AppCard title="a" :class="wide ? 'w-full' : 'max-w-xl'"><template #default><FigureTable /></template></AppCard>`)).toContain('kuna/card-widths')
    expect(await rulesBroken('<AppCard title="a" class="max-w-[40rem]"><FigureTable /></AppCard>')).toContain('kuna/card-widths')
  })

  it('leaves a card of words, a card without a cap, a cap inside the card and the gallery alone', async () => {
    expect(await rulesBroken('<AppCard title="a" class="max-w-2xl"><p>b</p></AppCard>')).not.toContain('kuna/card-widths')
    expect(await rulesBroken('<AppCard title="a" class="w-full"><FigureTable /></AppCard>')).not.toContain('kuna/card-widths')
    expect(await rulesBroken('<AppCard title="a" class="max-w-full sm:max-w-none"><FigureTable /></AppCard>')).not.toContain('kuna/card-widths')
    expect(await rulesBroken('<AppCard title="a"><p class="max-w-prose">b</p><FigureTable /></AppCard>')).not.toContain('kuna/card-widths')
    expect(await rulesBroken('<AppCard title="a" class="max-w-md"><FigureTable /></AppCard>', 'src/shell/gallery/PlantedSpecimens.vue')).not.toContain('kuna/card-widths')
  })
})
