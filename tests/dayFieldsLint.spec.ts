import { join } from 'node:path'
import { ESLint } from 'eslint'
import { describe, expect, it } from 'vitest'

import { kunaConfig } from '../eslint.config.js'
import baseline from '../scripts/lint-baseline.json'

describe('the lint rules that keep days and times on DayField and DayTimeField', { timeout: 120_000 }, () => {
  const root = join(import.meta.dirname, '..')
  const eslint = new ESLint({ cwd: root, overrideConfigFile: true, overrideConfig: kunaConfig(baseline) })
  const rulesBroken = async (template: string) => {
    const [result] = await eslint.lintText(`<template>\n  ${template}\n</template>\n`, { filePath: join(root, 'src/apps/planted/presentation/PlantedScreen.vue') })
    return (result?.messages ?? []).flatMap((message) => (message.ruleId === null ? [] : [message.ruleId]))
  }

  it('refuses a native date field and a native day and time field', async () => {
    expect(await rulesBroken('<UInput v-model="a" type="date" aria-label="a" />')).toContain('kuna/day-fields')
    expect(await rulesBroken('<input v-model="a" type="datetime-local" aria-label="a" />')).toContain('kuna/day-fields')
  })

  it("refuses the settlement's times as they were typed before DayTimeField", async () => {
    const settlementTimes = `<UFormField label="Left">
        <UInput v-model="fields.left" type="datetime-local" class="w-full" data-testid="trip-left" />
      </UFormField>`
    expect(await rulesBroken(settlementTimes)).toContain('kuna/day-fields')
  })

  it('leaves DayField, DayTimeField and other native fields alone', async () => {
    expect(await rulesBroken('<DayField v-model="a" aria-label="a" />')).not.toContain('kuna/day-fields')
    expect(await rulesBroken('<DayTimeField v-model="a" />')).not.toContain('kuna/day-fields')
    expect(await rulesBroken('<UInput v-model="a" type="number" aria-label="a" />')).not.toContain('kuna/day-fields')
  })

  it('refuses a label around either field, which sends a tap on the day to the calendar button', async () => {
    expect(await rulesBroken('<label>Day <DayField v-model="a" /></label>')).toContain('kuna/day-field-labels')
    expect(await rulesBroken('<label>Left <DayTimeField v-model="a" /></label>')).toContain('kuna/day-field-labels')
  })

  it('passes the settlement edit page as it is now', async () => {
    const [result] = await eslint.lintFiles([join(root, 'src/apps/company/packs/hr-doo/presentation/trips/SettlementEditScreen.vue')])
    expect((result?.messages ?? []).map((message) => message.ruleId)).not.toContain('kuna/day-fields')
  })
})
