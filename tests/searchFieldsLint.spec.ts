import { join } from 'node:path'
import { ESLint } from 'eslint'
import { describe, expect, it } from 'vitest'

import { kunaConfig } from '../eslint.config.js'
import baseline from '../scripts/lint-baseline.json'

describe('the lint rule that keeps every search over a list on SearchField', { timeout: 120_000 }, () => {
  const root = join(import.meta.dirname, '..')
  const eslint = new ESLint({ cwd: root, overrideConfigFile: true, overrideConfig: kunaConfig(baseline) })
  const rulesBroken = async (template: string, file = 'src/apps/planted/presentation/PlantedScreen.vue') => {
    const [result] = await eslint.lintText(`<template>\n  ${template}\n</template>\n`, { filePath: join(root, file) })
    return (result?.messages ?? []).flatMap((message) => (message.ruleId === null ? [] : [message.ruleId]))
  }

  it('refuses an input with the search icon, written plain or bound', async () => {
    expect(await rulesBroken('<UInput v-model="a" icon="i-lucide-search" aria-label="a" />')).toContain('kuna/search-fields')
    expect(await rulesBroken(`<UInput v-model="a" :icon="'i-lucide-search'" aria-label="a" />`)).toContain('kuna/search-fields')
    expect(await rulesBroken('<u-input v-model="a" icon="i-lucide-search" aria-label="a" />')).toContain('kuna/search-fields')
  })

  it('leaves another input, a search button, SearchField and the shared component itself alone', async () => {
    expect(await rulesBroken('<UInput v-model="a" icon="i-lucide-at-sign" aria-label="a" />')).not.toContain('kuna/search-fields')
    expect(await rulesBroken('<UButton icon="i-lucide-search" label="a" />')).not.toContain('kuna/search-fields')
    expect(await rulesBroken('<SearchField v-model="a" label="a" placeholder="a" />')).not.toContain('kuna/search-fields')
    expect(await rulesBroken('<UInput v-model="a" icon="i-lucide-search" aria-label="a" />', 'src/shared/ui/SearchField.vue')).not.toContain('kuna/search-fields')
  })
})
