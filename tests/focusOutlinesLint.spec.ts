import { join } from 'node:path'
import { ESLint } from 'eslint'
import { describe, expect, it } from 'vitest'

import { kunaConfig } from '../eslint.config.js'
import baseline from '../scripts/lint-baseline.json'

describe('the lint rule that keeps a style block from drawing its own focus ring', { timeout: 120_000 }, () => {
  const root = join(import.meta.dirname, '..')
  const eslint = new ESLint({ cwd: root, overrideConfigFile: true, overrideConfig: kunaConfig(baseline) })
  const rulesBroken = async (style: string, file = 'src/apps/planted/presentation/PlantedList.vue') => {
    const [result] = await eslint.lintText(`<template>\n  <button type="button" class="planted-toggle">a</button>\n</template>\n\n<style scoped>\n${style}\n</style>\n`, { filePath: join(root, file) })
    return (result?.messages ?? []).flatMap((message) => (message.ruleId === null ? [] : [message.ruleId]))
  }

  it('refuses an outline in a style block, on focus or not', async () => {
    expect(await rulesBroken('.planted-toggle:focus-visible {\n  outline: 2px solid var(--accent);\n  outline-offset: 2px;\n}')).toContain('kuna/focus-outlines')
    expect(await rulesBroken('.planted-toggle:focus-visible {\n  outline-offset: 0;\n}')).toContain('kuna/focus-outlines')
    expect(await rulesBroken('.planted-toggle {\n  outline: none;\n}')).toContain('kuna/focus-outlines')
  })

  it('leaves other declarations in a style block alone', async () => {
    expect(await rulesBroken('.planted-toggle:focus-visible {\n  text-decoration-color: var(--accent);\n}')).not.toContain('kuna/focus-outlines')
    expect(await rulesBroken('.planted-toggle {\n  border: 1px solid var(--border-default);\n}')).not.toContain('kuna/focus-outlines')
  })
})
