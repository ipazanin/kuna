import { join } from 'node:path'
import { ESLint } from 'eslint'
import { describe, expect, it } from 'vitest'

import { kunaConfig } from '../eslint.config.js'
import baseline from '../scripts/lint-baseline.json'

describe("the lint rule that keeps an edit page's fill to reading", { timeout: 120_000 }, () => {
  const root = join(import.meta.dirname, '..')
  const eslint = new ESLint({ cwd: root, overrideConfigFile: true, overrideConfig: kunaConfig(baseline) })
  const rulesBroken = async (script: string) => {
    const page = `<script setup lang="ts">\nimport { ref } from 'vue'\nimport { useEditPageForm } from '../../../../shared/ui/useEditPageForm'\n${script}\n</script>\n`
    const [result] = await eslint.lintText(page, { filePath: join(root, 'src/apps/planted/presentation/PlantedEditScreen.vue') })
    return (result?.messages ?? []).flatMap((message) => (message.ruleId === null ? [] : [message.ruleId]))
  }
  const pageWith = (fill: string, before = '') =>
    `const books = { workbook: null, status: 'ready' }\nconst shown = ref(0)\nconst fields = { name: '' }\nlet keys = 0\n${before}\nuseEditPageForm({ books, address: [], adding: () => true, named: () => null, fill: ${fill} })`

  it('refuses a fill that sets page state, by assignment, a count, a ref or Object.assign', async () => {
    expect(await rulesBroken(pageWith('() => { shown.value = 1; return {} }'))).toContain('kuna/edit-page-fills')
    expect(await rulesBroken(pageWith('() => ({ key: (keys += 1) })'))).toContain('kuna/edit-page-fills')
    expect(await rulesBroken(pageWith('() => ({ key: keys++ })'))).toContain('kuna/edit-page-fills')
    expect(await rulesBroken(pageWith('() => Object.assign(fields, { name: "Bakery" })'))).toContain('kuna/edit-page-fills')
  })

  it('refuses it in a function of the page the fill names or calls', async () => {
    expect(await rulesBroken(pageWith('fillPlanted', 'function fillPlanted() {\n  fields.name = ""\n  return fields\n}'))).toContain('kuna/edit-page-fills')
    expect(await rulesBroken(pageWith('() => [part()]', 'const part = () => ({ key: (keys += 1) })'))).toContain('kuna/edit-page-fills')
  })

  it('leaves a fill alone that builds its form from what it declares itself', async () => {
    const reads =
      '(record) => {\n  let name = ""\n  const parts = [1, 2].map((part, place) => ({ part, key: place + 1 }))\n  const form = { name, parts }\n  name = "Bakery"\n  form.name = name\n  return form\n}'
    expect(await rulesBroken(pageWith(reads))).not.toContain('kuna/edit-page-fills')
  })
})
