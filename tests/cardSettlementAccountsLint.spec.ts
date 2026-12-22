import { join } from 'node:path'
import { ESLint } from 'eslint'
import { describe, expect, it } from 'vitest'

import { kunaConfig } from '../eslint.config.js'
import baseline from '../scripts/lint-baseline.json'

describe('the lint rule that builds the card settlement accounts in one place', { timeout: 120_000 }, () => {
  const root = join(import.meta.dirname, '..')
  const eslint = new ESLint({ cwd: root, overrideConfigFile: true, overrideConfig: kunaConfig(baseline) })
  const rulesBroken = async (file: string, source: string) => {
    const [result] = await eslint.lintText(source, { filePath: join(root, file) })
    return (result?.messages ?? []).flatMap((message) => (message.ruleId === null ? [] : [message.ruleId]))
  }
  const plain = 'export const planted = (settings: { readonly cardSettlementIbans: readonly string[] }): ReadonlySet<string> => new Set(settings.cardSettlementIbans)\n'
  const chained = 'export const planted = (settings?: { readonly cardSettlementIbans: readonly string[] }): ReadonlySet<string> => new Set(settings?.cardSettlementIbans)\n'

  it('refuses a set built from the setting outside its owner, in source and in specs', async () => {
    expect(await rulesBroken('src/apps/company/planted/planted.ts', plain)).toContain('kuna/card-settlement-accounts')
    expect(await rulesBroken('src/apps/company/planted/planted.ts', chained)).toContain('kuna/card-settlement-accounts')
    expect(await rulesBroken('tests/planted.spec.ts', plain)).toContain('kuna/card-settlement-accounts')
  })

  it('leaves the owner alone', async () => {
    expect(await rulesBroken('src/apps/company/settings/domain/cardSettlementAccounts.ts', plain)).not.toContain('kuna/card-settlement-accounts')
  })
})
