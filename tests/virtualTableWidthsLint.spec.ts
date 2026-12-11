import { join } from 'node:path'
import { ESLint } from 'eslint'
import { describe, expect, it } from 'vitest'

import { kunaConfig } from '../eslint.config.js'
import baseline from '../scripts/lint-baseline.json'

describe('the lint rule that gives a virtual table set column widths', { timeout: 120_000 }, () => {
  const root = join(import.meta.dirname, '..')
  const eslint = new ESLint({ cwd: root, overrideConfigFile: true, overrideConfig: kunaConfig(baseline) })
  const rulesBroken = async (source: string) => {
    const [result] = await eslint.lintText(source, { filePath: join(root, 'src/apps/planted/presentation/PlantedTable.vue') })
    return (result?.messages ?? []).flatMap((message) => (message.ruleId === null ? [] : [message.ruleId]))
  }
  const nativeTable = (heads: string) =>
    `<template>\n  <FigureTable>\n    <thead><tr>${heads}</tr></thead>\n    <tbody v-for="item in items" :key="item" :ref="measure"><tr><td>{{ item }}</td></tr></tbody>\n  </FigureTable>\n</template>\n`
  const virtualUTable = (columns: string) =>
    `<script setup lang="ts">\nconst WIDE = 'w-48 @4xl:w-64'\nconst columns = [${columns}]\n</script>\n\n<template>\n  <UTable :data="rows" :columns="columns" :virtualize="{ estimateSize: 60 }" />\n</template>\n`

  it('refuses a table of measured rows with two header cells that take their width from the rows', async () => {
    expect(await rulesBroken(nativeTable('<th class="w-28">Day</th><th>Payee</th><th class="text-start">Category</th>'))).toContain('kuna/virtual-table-widths')
  })

  it('leaves a table of measured rows alone when one header cell takes the rest, a width written plain, bound or behind a container step', async () => {
    expect(await rulesBroken(nativeTable('<th class="w-28">Day</th><th>Payee</th><th :class="lead ? \'w-32 @4xl:w-40\' : \'\'">Category</th><th class="w-0" />'))).not.toContain(
      'kuna/virtual-table-widths',
    )
  })

  it('leaves a table without measured rows alone', async () => {
    expect(await rulesBroken('<template>\n  <table><thead><tr><th>A</th><th>B</th></tr></thead></table>\n</template>\n')).not.toContain('kuna/virtual-table-widths')
  })

  it("refuses a virtual UTable whose columns' header classes leave two columns without a width, a min or max width not counting", async () => {
    expect(
      await rulesBroken(
        virtualUTable(
          "{ id: 'date', header: 'Date', meta: { class: { th: 'w-30' } } }, { id: 'name', header: 'Name' }, { id: 'amount', header: 'Amount', meta: { class: { th: 'max-w-36 text-end' } } }",
        ),
      ),
    ).toContain('kuna/virtual-table-widths')
  })

  it('leaves a virtual UTable alone when every column but one names a width, through a constant too', async () => {
    expect(
      await rulesBroken(
        virtualUTable("{ id: 'date', header: 'Date', meta: { class: { th: 'w-30' } } }, { id: 'name', header: 'Name', meta: { class: { th: WIDE } } }, { id: 'category', header: 'Category' }"),
      ),
    ).not.toContain('kuna/virtual-table-widths')
  })
})
