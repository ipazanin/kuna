import { join } from 'node:path'
import { ESLint } from 'eslint'
import { describe, expect, it } from 'vitest'

import { kunaConfig } from '../eslint.config.js'
import baseline from '../scripts/lint-baseline.json'

describe('the lint rule that keeps a list or a text from scrolling in a box of its own', { timeout: 120_000 }, () => {
  const root = join(import.meta.dirname, '..')
  const eslint = new ESLint({ cwd: root, overrideConfigFile: true, overrideConfig: kunaConfig(baseline) })
  const rulesBroken = async (template: string, filePath = 'src/apps/planted/presentation/PlantedList.vue') => {
    const [result] = await eslint.lintText(`<template>\n  ${template}\n</template>\n`, { filePath: join(root, filePath) })
    return (result?.messages ?? []).flatMap((message) => (message.ruleId === null ? [] : [message.ruleId]))
  }

  it('refuses a set height that scrolls, in an app and in shared code', async () => {
    expect(await rulesBroken('<ul class="max-h-64 overflow-y-auto"><li>a</li></ul>')).toContain('kuna/scroll-boxes')
    expect(await rulesBroken('<pre class="max-h-64 overflow-y-auto">{{ a }}</pre>', 'src/shared/ai/presentation/PlantedRow.vue')).toContain('kuna/scroll-boxes')
    expect(await rulesBroken('<div class="h-96 overflow-auto">a</div>')).toContain('kuna/scroll-boxes')
    expect(await rulesBroken('<div class="max-h-[20rem] overflow-y-scroll">a</div>')).toContain('kuna/scroll-boxes')
  })

  it('refuses the pair behind a variant and across a plain and a bound class', async () => {
    expect(await rulesBroken('<div class="sm:max-h-64 sm:overflow-y-auto">a</div>')).toContain('kuna/scroll-boxes')
    expect(await rulesBroken('<div class="max-h-64" :class="a ? \'overflow-y-auto\' : \'\'">a</div>')).toContain('kuna/scroll-boxes')
  })

  it('leaves a set height that does not scroll, a scroll with no set height and a height from the room there is alone', async () => {
    expect(await rulesBroken('<div class="max-h-[70dvh]">a</div>')).not.toContain('kuna/scroll-boxes')
    expect(await rulesBroken('<div class="min-h-0 flex-1 overflow-y-auto">a</div>')).not.toContain('kuna/scroll-boxes')
    expect(await rulesBroken('<div class="h-full overflow-auto">a</div>')).not.toContain('kuna/scroll-boxes')
    expect(await rulesBroken('<div class="max-h-(--reka-popover-content-available-height) overflow-y-auto">a</div>')).not.toContain('kuna/scroll-boxes')
  })
})
