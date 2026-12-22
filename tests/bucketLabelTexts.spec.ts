import { nextTick, ref } from 'vue'
import { describe, expect, it } from 'vitest'

import { DEFAULT_SETTINGS } from '../src/apps/company/settings/domain/settings'
import type { Settings } from '../src/apps/company/settings/domain/settings'
import { pinLanguage, unpinLanguage } from './support/pinnedLanguage'

async function labelTextsInCroatian(): Promise<typeof import('../src/apps/company/settings/presentation/useBucketLabelTexts')> {
  await pinLanguage('hr')
  const texts = await import('../src/apps/company/settings/presentation/useBucketLabelTexts')
  unpinLanguage()
  return texts
}

describe('bucket label texts on a Croatian screen', () => {
  it('keeps the English name typed on into a longer label instead of showing the Croatian name', async () => {
    const { useBucketLabelTexts } = await labelTextsInCroatian()
    const draft = ref<Settings>(DEFAULT_SETTINGS)
    const { texts, updateLabel } = useBucketLabelTexts(draft)

    updateLabel('income', 'Income')
    await nextTick()
    expect(texts.value.income).toBe('Income')
    expect(draft.value.bucketLabels.income).toBeNull()

    updateLabel('income', 'Income statement')
    await nextTick()
    expect(texts.value.income).toBe('Income statement')
    expect(draft.value.bucketLabels.income).toBe('Income statement')
  })

  it('shows the saved labels again when the draft is discarded', async () => {
    const { useBucketLabelTexts } = await labelTextsInCroatian()
    const draft = ref<Settings>(DEFAULT_SETTINGS)
    const { texts, updateLabel } = useBucketLabelTexts(draft)

    updateLabel('income', 'Sales')
    await nextTick()
    draft.value = DEFAULT_SETTINGS
    await nextTick()
    expect(texts.value.income).toBe('Prihodi')
  })
})
