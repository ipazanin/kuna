import { join } from 'node:path'
import { ESLint } from 'eslint'
import { describe, expect, it } from 'vitest'

import { editPageStateHolders, kunaConfig } from '../eslint.config.js'
import baseline from '../scripts/lint-baseline.json'

describe('the lint rule that keeps an edit page from holding its own record and opened fields', { timeout: 120_000 }, () => {
  const root = join(import.meta.dirname, '..')
  const eslint = new ESLint({ cwd: root, overrideConfigFile: true, overrideConfig: kunaConfig(baseline) })
  const rulesBroken = async (script: string, filePath = 'src/apps/planted/presentation/PlantedEditScreen.vue') => {
    const page = `<script setup lang="ts">\nimport { ref } from 'vue'\n${script}\n</script>\n`
    const [result] = await eslint.lintText(page, { filePath: join(root, filePath) })
    return (result?.messages ?? []).flatMap((message) => (message.ruleId === null ? [] : [message.ruleId]))
  }
  const editPage = "import EditPage from '../../../../shared/ui/EditPage.vue'\nimport { useHeldRecord } from '../../../../shared/ui/detailsPage'"

  it('refuses useHeldRecord, and opened or starting fields of its own, on a page that renders an edit page', async () => {
    expect(await rulesBroken(`${editPage}\nconst { record } = useHeldRecord(() => null, () => false)`)).toContain('kuna/edit-page-state')
    expect(await rulesBroken(`${editPage}\nconst opened = ref('')`)).toContain('kuna/edit-page-state')
    expect(await rulesBroken(`${editPage}\nconst startFields = ref({})`)).toContain('kuna/edit-page-state')
    expect(await rulesBroken(`${editPage}\nconst filled = ref({ form: '' })`)).toContain('kuna/edit-page-state')
  })

  it('leaves a details page that holds its record, and a local of the same name inside a function, alone', async () => {
    expect(await rulesBroken("import { useHeldRecord } from '../../../../shared/ui/detailsPage'\nconst { record } = useHeldRecord(() => null, () => false)")).not.toContain('kuna/edit-page-state')
    expect(await rulesBroken(`${editPage}\nfunction toggle(open: boolean) {\n  const opened = !open\n  return opened\n}`)).not.toContain('kuna/edit-page-state')
  })

  it('names as its only exceptions the two edit pages that still hold their own, each of which it still finds', async () => {
    expect(editPageStateHolders).toEqual(['src/apps/investments/transactions/presentation/TransactionEditScreen.vue', 'src/apps/spending/entries/presentation/EntryEditScreen.vue'])
    const plain = new ESLint({ cwd: root, overrideConfigFile: true, overrideConfig: kunaConfig(baseline).map((block) => (block.name === 'kuna/edit-page-state' ? { ...block, ignores: [] } : block)) })
    const results = await plain.lintFiles(editPageStateHolders.map((path) => join(root, path)))
    expect(results.map((result) => result.messages.some((message) => message.ruleId === 'kuna/edit-page-state'))).toEqual([true, true])
  })
})
