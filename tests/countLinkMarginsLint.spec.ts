import { join } from 'node:path'
import { ESLint } from 'eslint'
import { describe, expect, it } from 'vitest'

import { kunaConfig } from '../eslint.config.js'
import baseline from '../scripts/lint-baseline.json'

describe('the lint rule that leaves the place of a CountLink under a row to the row', { timeout: 120_000 }, () => {
  const root = join(import.meta.dirname, '..')
  const eslint = new ESLint({ cwd: root, overrideConfigFile: true, overrideConfig: kunaConfig(baseline) })
  const rulesBroken = async (template: string) => {
    const [result] = await eslint.lintText(`<template>\n  ${template}\n</template>\n`, { filePath: join(root, 'src/apps/planted/presentation/PlantedCard.vue') })
    return (result?.messages ?? []).flatMap((message) => (message.ruleId === null ? [] : [message.ruleId]))
  }
  const link = (classes: string) => `<CountLink :count="3" label="3 rules" link-label="3 rules for Fuel" to="/" test-id="planted-rules" ${classes} />`

  it('refuses a margin in a plain class, behind a variant and negative alike', async () => {
    for (const classes of ['class="ms-10"', 'class="self-start sm:mb-2"', 'class="-mt-1"', 'class="max-sm:mx-4"', 'class="m-0"', 'class="my-1"', 'class="me-2"']) {
      expect(await rulesBroken(link(classes)), classes).toContain('kuna/count-link-margins')
    }
    expect(await rulesBroken('<count-link :count="3" label="3 rules" link-label="3 rules for Fuel" to="/" test-id="planted-rules" class="ms-4" />')).toContain('kuna/count-link-margins')
  })

  it('refuses a margin in a bound class, as a string, an object key or a template literal', async () => {
    for (const classes of [`:class="'ms-9.5'"`, `:class="['self-start', 'sm:ms-10.5']"`, `:class="{ 'mb-2': true }"`, ':class="`ms-${4}`"']) {
      expect(await rulesBroken(link(classes)), classes).toContain('kuna/count-link-margins')
    }
  })

  it('leaves a CountLink without a margin and a margin on anything else alone', async () => {
    for (const classes of ['', 'class="self-start"', `:class="['self-start']"`, 'class="min-w-0"']) {
      expect(await rulesBroken(link(classes)), classes).not.toContain('kuna/count-link-margins')
    }
    expect(await rulesBroken('<UButton label="a" class="ms-4 sm:mb-2" />')).not.toContain('kuna/count-link-margins')
  })
})
