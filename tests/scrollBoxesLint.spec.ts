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
  const styleBroken = async (css: string) => {
    const [result] = await eslint.lintText(`<template>\n  <div class="frame">a</div>\n</template>\n\n<style scoped>\n${css}\n</style>\n`, {
      filePath: join(root, 'src/apps/planted/presentation/PlantedList.vue'),
    })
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

  it('refuses a rule of a style block that sets a height and scrolls inside it', async () => {
    expect(await styleBroken('.frame {\n  max-height: max(24rem, calc(100dvh - 25rem));\n  overflow: auto;\n}')).toContain('kuna/scroll-boxes')
    expect(await styleBroken('.frame {\n  height: 20rem;\n  overflow-y: scroll;\n}')).toContain('kuna/scroll-boxes')
    expect(await styleBroken('.frame {\n  max-height: 30rem;\n  overflow: hidden auto;\n}')).toContain('kuna/scroll-boxes')
  })

  it('leaves a style block whose height follows the room, whose scroll only runs sideways or whose height and scroll sit in different rules alone', async () => {
    expect(await styleBroken('.frame {\n  max-height: 100%;\n  overflow: auto;\n}')).not.toContain('kuna/scroll-boxes')
    expect(await styleBroken('.frame {\n  max-height: 20rem;\n  overflow-x: auto;\n}')).not.toContain('kuna/scroll-boxes')
    expect(await styleBroken('.frame {\n  max-height: 20rem;\n}\n\n.frame > div {\n  overflow: auto;\n}')).not.toContain('kuna/scroll-boxes')
    expect(await styleBroken('.frame {\n  line-height: 2rem;\n  min-height: 4rem;\n  overflow: auto;\n}')).not.toContain('kuna/scroll-boxes')
  })

  it('refuses a scrolling element that binds its height in a style, or fills a parent that does', async () => {
    expect(await rulesBroken('<div class="overflow-y-auto" :style="{ maxHeight: `${tall}px` }">a</div>')).toContain('kuna/scroll-boxes')
    expect(await rulesBroken('<div :style="{ height: `${tall}px` }"><table class="h-full overflow-auto"><tr><td>a</td></tr></table></div>')).toContain('kuna/scroll-boxes')
  })

  it('leaves a bound height with no scroll, and a full-height scroll under a parent whose height is no binding, alone', async () => {
    expect(await rulesBroken('<div :style="{ height: `${tall}px` }"><canvas class="h-full" /></div>')).not.toContain('kuna/scroll-boxes')
    expect(await rulesBroken('<div class="overflow-x-auto" :style="{ height: `${tall}px` }">a</div>')).not.toContain('kuna/scroll-boxes')
    expect(await rulesBroken('<div :style="{ width: `${wide}px` }"><div class="h-full overflow-auto">a</div></div>')).not.toContain('kuna/scroll-boxes')
  })
})
