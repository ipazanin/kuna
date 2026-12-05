import { join } from 'node:path'
import { ESLint } from 'eslint'
import { describe, expect, it } from 'vitest'

import { kunaConfig } from '../eslint.config.js'
import baseline from '../scripts/lint-baseline.json'

describe('the lint rule that gives every row the same hover background', { timeout: 120_000 }, () => {
  const root = join(import.meta.dirname, '..')
  const eslint = new ESLint({ cwd: root, overrideConfigFile: true, overrideConfig: kunaConfig(baseline) })
  const hoverRefusals = async (markup: string) => {
    const [result] = await eslint.lintText(`<template>\n  ${markup}\n</template>\n`, { filePath: join(root, 'src/apps/planted/presentation/PlantedRows.vue') })
    return (result?.messages ?? []).filter((message) => message.ruleId === 'better-tailwindcss/no-restricted-classes' && message.message.includes('answers the pointer'))
  }

  it('refuses a faded hover background in a class, a bound class and a variant chain', async () => {
    expect(await hoverRefusals('<li class="px-4 hover:bg-elevated/40" />')).toHaveLength(1)
    expect(await hoverRefusals('<li :class="{ \'cursor-pointer hover:bg-elevated/60\': picking }" />')).toHaveLength(1)
    expect(await hoverRefusals('<li class="sm:hover:bg-elevated/40" />')).toHaveLength(1)
  })

  it('leaves the full hover background and a faded background that is not a hover', async () => {
    expect(await hoverRefusals('<li class="transition-colors hover:bg-elevated" />')).toEqual([])
    expect(await hoverRefusals('<li class="bg-elevated/40" />')).toEqual([])
  })
})
