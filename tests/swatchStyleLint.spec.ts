import { join } from 'node:path'
import { ESLint } from 'eslint'
import { describe, expect, it } from 'vitest'

import { kunaConfig } from '../eslint.config.js'
import baseline from '../scripts/lint-baseline.json'

describe('the lint rule that keeps a style block from drawing its own colour swatch', { timeout: 120_000 }, () => {
  const root = join(import.meta.dirname, '..')
  const eslint = new ESLint({ cwd: root, overrideConfigFile: true, overrideConfig: kunaConfig(baseline) })
  const rulesBroken = async (style: string, file = 'src/apps/planted/presentation/PlantedList.vue') => {
    const [result] = await eslint.lintText(`<template>\n  <span class="planted-key">a</span>\n</template>\n\n<style scoped>\n${style}\n</style>\n`, { filePath: join(root, file) })
    return (result?.messages ?? []).flatMap((message) => (message.ruleId === null ? [] : [message.ruleId]))
  }

  it('refuses a style block that draws a swatch or one of its marks', async () => {
    expect(await rulesBroken('.swatch {\n  width: 0.625rem;\n  height: 0.625rem;\n  border-radius: 2px;\n}')).toContain('kuna/swatch-style')
    expect(await rulesBroken('.planted-row .swatch {\n  grid-area: swatch;\n}')).toContain('kuna/swatch-style')
    expect(await rulesBroken('.swatch.hollow {\n  box-shadow: inset 0 0 0 1.5px var(--tone-warning);\n}')).toContain('kuna/swatch-style')
    expect(await rulesBroken('.swatch-bar {\n  width: 12px;\n}')).toContain('kuna/swatch-style')
  })

  it('leaves a grid area named swatch and a class that only holds the word alone', async () => {
    expect(await rulesBroken(".planted-row {\n  grid-template-areas: 'swatch name';\n}")).not.toContain('kuna/swatch-style')
    expect(await rulesBroken('.colour-swatches {\n  display: flex;\n}')).not.toContain('kuna/swatch-style')
  })
})
