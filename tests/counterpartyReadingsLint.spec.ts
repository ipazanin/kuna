import { join } from 'node:path'
import { ESLint } from 'eslint'
import { describe, expect, it } from 'vitest'

import { kunaConfig } from '../eslint.config.js'
import baseline from '../scripts/lint-baseline.json'

describe('the lint rule that makes a counterparty reading in one place', { timeout: 120_000 }, () => {
  const root = join(import.meta.dirname, '..')
  const eslint = new ESLint({ cwd: root, overrideConfigFile: true, overrideConfig: kunaConfig(baseline) })
  const rulesBroken = async (file: string, source: string) => {
    const [result] = await eslint.lintText(source, { filePath: join(root, file) })
    return (result?.messages ?? []).flatMap((message) => (message.ruleId === null ? [] : [message.ruleId]))
  }
  const handMade = 'export const planted = { cardSettlementIbans: new Set<string>(), mergedByKey: new Map<string, string>() }\n'
  const spread = 'export const planted = (reading: { readonly mergedByKey: ReadonlyMap<string, string> }) => ({ ...reading, mergedByKey: new Map<string, string>() })\n'
  const read = 'export const planted = ({ mergedByKey }: { readonly mergedByKey: ReadonlyMap<string, string> }) => mergedByKey.size\n'

  it('refuses a reading built by hand outside its owner, in source and in specs', async () => {
    expect(await rulesBroken('src/apps/company/planted/planted.ts', handMade)).toContain('kuna/counterparty-readings')
    expect(await rulesBroken('src/apps/company/planted/planted.ts', spread)).toContain('kuna/counterparty-readings')
    expect(await rulesBroken('tests/planted.spec.ts', handMade)).toContain('kuna/counterparty-readings')
  })

  it('leaves the owner and a reader of a reading alone', async () => {
    expect(await rulesBroken('src/apps/company/counterparties/domain/counterpartyIdentity.ts', handMade)).not.toContain('kuna/counterparty-readings')
    expect(await rulesBroken('src/apps/company/planted/planted.ts', read)).not.toContain('kuna/counterparty-readings')
  })
})
