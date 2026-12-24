import { join } from 'node:path'
import { ESLint } from 'eslint'
import { describe, expect, it } from 'vitest'

import { kunaConfig } from '../eslint.config.js'
import baseline from '../scripts/lint-baseline.json'

describe('the lint rule that keeps a style block from sticking a heading to the sticky band', { timeout: 120_000 }, () => {
  const root = join(import.meta.dirname, '..')
  const eslint = new ESLint({ cwd: root, overrideConfigFile: true, overrideConfig: kunaConfig(baseline) })
  const rulesBroken = async (style: string, file = 'src/apps/planted/presentation/PlantedList.vue') => {
    const [result] = await eslint.lintText(`<template>\n  <h2 class="planted-heading">a</h2>\n</template>\n\n<style scoped>\n${style}\n</style>\n`, { filePath: join(root, file) })
    return (result?.messages ?? []).flatMap((message) => (message.ruleId === null ? [] : [message.ruleId]))
  }

  it('refuses a style block that sticks to the sticky band', async () => {
    expect(await rulesBroken('.planted-heading {\n  position: sticky;\n  top: var(--sticky-band);\n  z-index: 1;\n}')).toContain('kuna/sticky-band')
    expect(await rulesBroken('.planted-heading {\n  top: calc(var(--sticky-band) + 1px);\n}')).toContain('kuna/sticky-band')
    expect(await rulesBroken('.planted-heading {\n  inset-block-start: var(--sticky-band);\n}')).toContain('kuna/sticky-band')
  })

  it('leaves a bar under the top bar and a scroll margin from the band alone', async () => {
    expect(await rulesBroken('.planted-heading {\n  position: sticky;\n  top: var(--top-bar-height);\n}')).not.toContain('kuna/sticky-band')
    expect(await rulesBroken('.planted-heading {\n  scroll-margin-top: calc(var(--sticky-band) + 0.75rem);\n}')).not.toContain('kuna/sticky-band')
  })
})
