import { join } from 'node:path'
import { ESLint } from 'eslint'
import { describe, expect, it } from 'vitest'

import { kunaConfig } from '../eslint.config.js'
import baseline from '../scripts/lint-baseline.json'

describe("the lint rule that words the chat's step refusals in the chat's language", { timeout: 120_000 }, () => {
  const root = join(import.meta.dirname, '..')
  const eslint = new ESLint({ cwd: root, overrideConfigFile: true, overrideConfig: kunaConfig(baseline) })
  const refusingFiles = [
    'src/apps/company/assistant/operations/plantedOperations.ts',
    'src/apps/company/packs/hr-doo/assistant/operations/plantedOperations.ts',
    'src/apps/spending/assistant/operations/plantedOperations.ts',
    'src/apps/assets/assistant/operations/plantedOperations.ts',
    'src/apps/loans/assistant/operations/plantedOperations.ts',
    'src/apps/investments/assistant/operations/plantedOperations.ts',
    'src/shared/app/proposedWrites.ts',
    'src/shared/app/operationInput.ts',
    'src/shared/app/operationTexts.ts',
    'src/shared/app/cardRecords.ts',
    'src/shell/assistant/kunaOperations.ts',
  ]
  const rulesBroken = async (file: string, source: string) => {
    const [result] = await eslint.lintText(source, { filePath: join(root, file) })
    return (result?.messages ?? []).flatMap((message) => (message.ruleId === null ? [] : [message.ruleId]))
  }

  it.each(refusingFiles)('refuses a step refusal written as a string or a template in %s', async (file) => {
    expect(await rulesBroken(file, "export function planted(): void {\n  throw new StepRefused('A planted refusal.')\n}\n")).toContain('kuna/worded-step-refusals')
    expect(await rulesBroken(file, 'export function planted(name: string): void {\n  throw new StepRefused(`${name} is planted.`)\n}\n')).toContain('kuna/worded-step-refusals')
    expect(await rulesBroken(file, "export function planted(gone: boolean): void {\n  throw new StepRefused(gone ? words.refusals.planted : 'A planted refusal.')\n}\n")).toContain(
      'kuna/worded-step-refusals',
    )
  })

  it.each(refusingFiles)('lets a refusal in %s read from words', async (file) => {
    expect(await rulesBroken(file, 'export function planted(): void {\n  throw new StepRefused(words.refusals.planted)\n}\n')).not.toContain('kuna/worded-step-refusals')
    expect(await rulesBroken(file, 'export function planted(gone: boolean): void {\n  throw new StepRefused(gone ? words.refusals.planted : words.refusals.other)\n}\n')).not.toContain(
      'kuna/worded-step-refusals',
    )
  })

  it.each(refusingFiles)('refuses a card refused with a string or a template in %s', async (file) => {
    const planted = [
      "export const planted = () => ({ refused: ['A planted card goes alone.'] })\n",
      'export const planted = (name: string) => ({ refused: [`${name} goes alone.`] })\n',
      "export const planted = (done: boolean) => ({ refused: [done ? 'A planted answer is given.' : words.refusals.planted] })\n",
      "export const planted = () => refused('A planted card goes alone.')\n",
      'export const planted = (name: string) => refused(`${name} goes alone.`)\n',
    ]
    for (const source of planted) expect(await rulesBroken(file, source)).toContain('kuna/worded-step-refusals')
  })

  it.each(refusingFiles)('lets a card refused in %s read from words', async (file) => {
    const planted = [
      'export const planted = () => ({ refused: [words.refusals.planted] })\n',
      "export const planted = () => ({ refused: [words.refusals.notAttached('photo')] })\n",
      'export const planted = (failure: Error) => ({ refused: [failure.message] })\n',
      'export const planted = () => refused(words.refusals.planted)\n',
    ]
    for (const source of planted) expect(await rulesBroken(file, source)).not.toContain('kuna/worded-step-refusals')
  })

  it.each(refusingFiles)('refuses what a card holds back or asks to check written as a string or a template in %s', async (file) => {
    const planted = [
      "export const planted = { heldBack: 'A planted row is left out.' }\n",
      'export const planted = (count: number) => ({ toCheck: `${count} planted lines differ.` })\n',
      'export const planted = { heldBack: (count: number) => `${count} planted rows wait.` }\n',
      'export function planted(count: number): readonly string[] {\n  const heldBack = [...(count === 0 ? [] : [`${count} planted rows wait.`])]\n  return heldBack\n}\n',
    ]
    for (const source of planted) expect(await rulesBroken(file, source)).toContain('kuna/worded-step-refusals')
  })

  it.each(refusingFiles)('lets what a card holds back in %s read from words, or hold nothing back', async (file) => {
    const planted = [
      'export const planted = { heldBack: null, toCheck: null }\n',
      'export const planted = { heldBack: (rows: readonly string[]) => (rows.length === 0 ? null : rows.join(" ")) }\n',
      'export function planted(count: number): readonly string[] {\n  const heldBack = [...(count === 0 ? [] : [plural(words.proposals.planted(count), count)])]\n  return heldBack\n}\n',
    ]
    for (const source of planted) expect(await rulesBroken(file, source)).not.toContain('kuna/worded-step-refusals')
  })

  it('leaves files outside the operations folders alone', async () => {
    expect(await rulesBroken('src/apps/company/packs/hr-doo/assistant/plantedReader.ts', "export function planted(): void {\n  throw new StepRefused('A planted refusal.')\n}\n")).not.toContain(
      'kuna/worded-step-refusals',
    )
  })
})
