import { join } from 'node:path'
import { ESLint } from 'eslint'
import { describe, expect, it } from 'vitest'

import { kunaConfig } from '../eslint.config.js'
import baseline from '../scripts/lint-baseline.json'

describe('the lint rule that keeps a link in a cell on in-cell', { timeout: 120_000 }, () => {
  const root = join(import.meta.dirname, '..')
  const eslint = new ESLint({ cwd: root, overrideConfigFile: true, overrideConfig: kunaConfig(baseline) })
  const rulesBroken = async (template: string) => {
    const [result] = await eslint.lintText(`<template>\n  ${template}\n</template>\n`, { filePath: join(root, 'src/apps/planted/presentation/PlantedRows.vue') })
    return (result?.messages ?? []).flatMap((message) => (message.ruleId === null ? [] : [message.ruleId]))
  }

  it('refuses a DrillLink that takes back its phone height with a negative margin, plain or bound', async () => {
    expect(await rulesBroken('<DrillLink kind="record" :to="a" class="text-highlighted max-sm:-my-3">b</DrillLink>')).toContain('kuna/drill-link-cells')
    expect(await rulesBroken('<DrillLink kind="record" :to="a" marked class="max-sm:-my-3.5">b</DrillLink>')).toContain('kuna/drill-link-cells')
    expect(await rulesBroken('<DrillLink kind="record" :to="a" :class="c ? \'max-sm:-mt-2\' : \'\'">b</DrillLink>')).toContain('kuna/drill-link-cells')
  })

  it('refuses min-h-0 behind max-sm: on a DrillLink', async () => {
    expect(await rulesBroken('<DrillLink kind="record" :to="a" class="max-sm:min-h-0 max-sm:py-3">b</DrillLink>')).toContain('kuna/drill-link-cells')
  })

  it('refuses a DrillLink in a cell of a FigureTable, a RecordRow or a data-table without in-cell', async () => {
    expect(await rulesBroken('<FigureTable><tbody><tr><th scope="col"><span><DrillLink kind="record" :to="a">b</DrillLink></span></th></tr></tbody></FigureTable>')).toContain('kuna/drill-link-cells')
    expect(await rulesBroken('<RecordRow :to="a"><td><DrillLink kind="rows" :to="a">b</DrillLink></td></RecordRow>')).toContain('kuna/drill-link-cells')
    expect(await rulesBroken('<RecordRow :to="a"><td><DrillLink kind="rows" :to="a" :in-cell="false">b</DrillLink></td></RecordRow>')).toContain('kuna/drill-link-cells')
    expect(await rulesBroken('<table class="data-table"><tbody><tr><td><DrillLink kind="rows" :to="a">b</DrillLink></td></tr></tbody></table>')).toContain('kuna/drill-link-cells')
  })

  it('leaves a DrillLink in a cell with in-cell or in-prose, and one in a grid drawn as a plain table, alone', async () => {
    expect(await rulesBroken('<RecordRow :to="a"><td><DrillLink kind="rows" :to="a" in-cell>b</DrillLink></td></RecordRow>')).not.toContain('kuna/drill-link-cells')
    expect(await rulesBroken('<RecordRow :to="a"><td><DrillLink kind="rows" :to="a" :in-prose="true">b</DrillLink></td></RecordRow>')).not.toContain('kuna/drill-link-cells')
    expect(await rulesBroken('<table><tbody><tr><td><DrillLink kind="rows" :to="a" class="tile">b</DrillLink></td></tr></tbody></table>')).not.toContain('kuna/drill-link-cells')
  })

  it('leaves in-cell, a margin on every width and the same classes on another element alone', async () => {
    expect(await rulesBroken('<DrillLink kind="record" :to="a" in-cell class="text-highlighted">b</DrillLink>')).not.toContain('kuna/drill-link-cells')
    expect(await rulesBroken('<DrillLink kind="record" :to="a" class="-mt-1">b</DrillLink>')).not.toContain('kuna/drill-link-cells')
    expect(await rulesBroken('<span class="max-sm:-my-3">b</span>')).not.toContain('kuna/drill-link-cells')
  })
})
