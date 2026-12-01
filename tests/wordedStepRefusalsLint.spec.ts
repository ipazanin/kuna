import { join } from 'node:path'
import { ESLint } from 'eslint'
import { describe, expect, it } from 'vitest'

import { kunaConfig } from '../eslint.config.js'
import baseline from '../scripts/lint-baseline.json'

describe("the lint rule that words the HR d.o.o. chat's step refusals in the chat's language", { timeout: 120_000 }, () => {
  const root = join(import.meta.dirname, '..')
  const eslint = new ESLint({ cwd: root, overrideConfigFile: true, overrideConfig: kunaConfig(baseline) })
  const operations = 'src/apps/company/packs/hr-doo/assistant/operations/plantedOperations.ts'
  const rulesBroken = async (file: string, source: string) => {
    const [result] = await eslint.lintText(source, { filePath: join(root, file) })
    return (result?.messages ?? []).flatMap((message) => (message.ruleId === null ? [] : [message.ruleId]))
  }

  it('refuses a step refusal written as a string or a template', async () => {
    expect(await rulesBroken(operations, "export function planted(): void {\n  throw new StepRefused('A planted refusal.')\n}\n")).toContain('kuna/worded-step-refusals')
    expect(await rulesBroken(operations, 'export function planted(name: string): void {\n  throw new StepRefused(`${name} is planted.`)\n}\n')).toContain('kuna/worded-step-refusals')
  })

  it('lets a refusal read from words, and leaves other files alone', async () => {
    expect(await rulesBroken(operations, 'export function planted(): void {\n  throw new StepRefused(words.refusals.planted)\n}\n')).not.toContain('kuna/worded-step-refusals')
    expect(await rulesBroken('src/apps/company/packs/hr-doo/assistant/plantedReader.ts', "export function planted(): void {\n  throw new StepRefused('A planted refusal.')\n}\n")).not.toContain(
      'kuna/worded-step-refusals',
    )
  })
})
