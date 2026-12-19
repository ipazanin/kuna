import { join } from 'node:path'
import { ESLint } from 'eslint'
import { describe, expect, it } from 'vitest'

import { kunaConfig } from '../eslint.config.js'
import baseline from '../scripts/lint-baseline.json'

describe('the lint rule that gives a virtual table set column widths and a fixed layout', { timeout: 120_000 }, () => {
  const root = join(import.meta.dirname, '..')
  const eslint = new ESLint({ cwd: root, overrideConfigFile: true, overrideConfig: kunaConfig(baseline) })
  const complaints = async (source: string) => {
    const [result] = await eslint.lintText(source, { filePath: join(root, 'src/apps/planted/presentation/PlantedTable.vue') })
    return (result?.messages ?? []).filter((message) => message.ruleId === 'kuna/virtual-table-widths').map((message) => message.message)
  }
  const unsetWidths = expect.stringContaining('gives every column but one a set width')
  const notFixed = expect.stringContaining('lays out its columns from the header')
  const zeroWidth = expect.stringContaining('not w-0')
  const figureTable = (heads: string, fixed = ' fixed') =>
    `<template>\n  <FigureTable${fixed}>\n    <thead><tr>${heads}</tr></thead>\n    <tbody v-for="item in items" :key="item" :ref="measure"><tr><td>{{ item }}</td></tr></tbody>\n  </FigureTable>\n</template>\n`
  const nativeTable = (classes: string) =>
    `<template>\n  <table class="${classes}">\n    <thead><tr><th class="w-28">Day</th><th>Payee</th></tr></thead>\n    <tbody v-for="item in items" :key="item" :ref="measure"><tr><td>{{ item }}</td></tr></tbody>\n  </table>\n</template>\n`
  const virtualUTable = (columns: string, ui = ` :ui="{ base: 'w-full table-fixed' }"`) =>
    `<script setup lang="ts">\nconst WIDE = 'w-48 @4xl:w-64'\nconst columns = [${columns}]\n</script>\n\n<template>\n  <UTable :data="rows" :columns="columns" :virtualize="{ estimateSize: 60 }"${ui} />\n</template>\n`
  const widthsSet = "{ id: 'date', header: 'Date', meta: { class: { th: 'w-30' } } }, { id: 'name', header: 'Name', meta: { class: { th: WIDE } } }, { id: 'category', header: 'Category' }"

  it('refuses a table of measured rows with two header cells that take their width from the rows', async () => {
    expect(await complaints(figureTable('<th class="w-28">Day</th><th>Payee</th><th class="text-start">Category</th>'))).toEqual([unsetWidths])
  })

  it('leaves a fixed table of measured rows alone when one header cell takes the rest, a width written plain, bound or behind a container step', async () => {
    expect(await complaints(figureTable('<th class="w-28">Day</th><th>Payee</th><th :class="lead ? \'w-32 @4xl:w-40\' : \'\'">Category</th><th class="w-11" />'))).toEqual([])
  })

  it('refuses a FigureTable of measured rows without fixed, or with fixed bound to false', async () => {
    expect(await complaints(figureTable('<th class="w-28">Day</th><th>Payee</th>', ''))).toEqual([notFixed])
    expect(await complaints(figureTable('<th class="w-28">Day</th><th>Payee</th>', ' :fixed="false"'))).toEqual([notFixed])
  })

  it('refuses a header cell of w-0, which a fixed layout gives no room', async () => {
    expect(await complaints(figureTable('<th class="w-0" /><th class="w-28">Day</th><th>Payee</th>'))).toEqual([zeroWidth])
  })

  it('asks a native table of measured rows for table-fixed beside a width, at every container width', async () => {
    expect(await complaints(nativeTable('w-full table-fixed'))).toEqual([])
    expect(await complaints(nativeTable('w-full'))).toEqual([notFixed])
    expect(await complaints(nativeTable('table-fixed'))).toEqual([notFixed])
    expect(await complaints(nativeTable('w-full @4xl:table-fixed'))).toEqual([notFixed])
  })

  it('leaves a table without measured rows alone', async () => {
    expect(await complaints('<template>\n  <table><thead><tr><th>A</th><th>B</th></tr></thead></table>\n</template>\n')).toEqual([])
  })

  it("refuses a virtual UTable whose columns' header classes leave two columns without a width, a min or max width not counting", async () => {
    expect(
      await complaints(
        virtualUTable(
          "{ id: 'date', header: 'Date', meta: { class: { th: 'w-30' } } }, { id: 'name', header: 'Name' }, { id: 'amount', header: 'Amount', meta: { class: { th: 'max-w-36 text-end' } } }",
        ),
      ),
    ).toEqual([unsetWidths])
  })

  it('leaves a virtual UTable alone when every column but one names a width, through a constant too, and its ui lays it out fixed', async () => {
    expect(await complaints(virtualUTable(widthsSet))).toEqual([])
  })

  it('refuses a virtual UTable whose ui base leaves out table-fixed, and one with a w-0 column', async () => {
    expect(await complaints(virtualUTable(widthsSet, ''))).toEqual([notFixed])
    expect(await complaints(virtualUTable(widthsSet, ` :ui="{ base: 'w-full' }"`))).toEqual([notFixed])
    expect(await complaints(virtualUTable(`{ id: 'pick', header: 'Pick', meta: { class: { th: 'w-0 pe-0' } } }, ${widthsSet}`))).toEqual([zeroWidth])
  })

  it('leaves a UTable without virtualize alone', async () => {
    expect(await complaints(virtualUTable(widthsSet, '').replace(' :virtualize="{ estimateSize: 60 }"', ''))).toEqual([])
  })
})
