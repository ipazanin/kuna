import { join } from 'node:path'
import { ESLint } from 'eslint'
import { describe, expect, it } from 'vitest'

import { kunaConfig } from '../eslint.config.js'
import baseline from '../scripts/lint-baseline.json'

describe("the lint rule that words the chat's step refusals in the chat's language", { timeout: 120_000 }, () => {
  const root = join(import.meta.dirname, '..')
  const eslint = new ESLint({ cwd: root, overrideConfigFile: true, overrideConfig: kunaConfig(baseline) })
  const refusingFiles = [
    'src/apps/company/packs/hr-doo/assistant/operations/plantedOperations.ts',
    'src/apps/spending/assistant/operations/plantedOperations.ts',
    'src/apps/assets/assistant/operations/plantedOperations.ts',
    'src/apps/loans/assistant/operations/plantedOperations.ts',
    'src/apps/investments/assistant/operations/plantedOperations.ts',
    'src/shared/app/proposedWrites.ts',
  ]
  const rulesBroken = async (file: string, source: string) => {
    const [result] = await eslint.lintText(source, { filePath: join(root, file) })
    return (result?.messages ?? []).flatMap((message) => (message.ruleId === null ? [] : [message.ruleId]))
  }

  it.each(refusingFiles)('refuses a step refusal written as a string or a template in %s', async (file) => {
    expect(await rulesBroken(file, "export function planted(): void {\n  throw new StepRefused('A planted refusal.')\n}\n")).toContain('kuna/worded-step-refusals')
    expect(await rulesBroken(file, 'export function planted(name: string): void {\n  throw new StepRefused(`${name} is planted.`)\n}\n')).toContain('kuna/worded-step-refusals')
  })

  it.each(refusingFiles)('lets a refusal in %s read from words', async (file) => {
    expect(await rulesBroken(file, 'export function planted(): void {\n  throw new StepRefused(words.refusals.planted)\n}\n')).not.toContain('kuna/worded-step-refusals')
  })

  it('leaves files outside the operations folders alone', async () => {
    expect(await rulesBroken('src/apps/company/packs/hr-doo/assistant/plantedReader.ts', "export function planted(): void {\n  throw new StepRefused('A planted refusal.')\n}\n")).not.toContain(
      'kuna/worded-step-refusals',
    )
  })
})
