import { describe, expect, it, vi } from 'vitest'

type Field = typeof import('../src/apps/company/packs/hr-doo/presentation/assets/clawbackField')

async function fieldIn(language: 'en' | 'hr'): Promise<Field> {
  vi.resetModules()
  vi.doMock('../src/shared/text/language', () => ({ language, intlLocale: language === 'hr' ? 'hr-HR' : 'en-GB' }))
  const field = await import('../src/apps/company/packs/hr-doo/presentation/assets/clawbackField')
  vi.doUnmock('../src/shared/text/language')
  return field
}

describe('the grant clawback field in English', () => {
  it('shows the stored keyword and amounts grouped with a decimal point, as the money fields above it do', async () => {
    const { clawbackShown } = await fieldIn('en')
    expect(clawbackShown('whole')).toBe('whole')
    expect(clawbackShown('2500.00')).toBe('2,500.00')
    expect(clawbackShown('800')).toBe('800.00')
    expect(clawbackShown('')).toBe('')
  })

  it('stores the keyword and amounts as the tab writes them', async () => {
    const { clawbackStored } = await fieldIn('en')
    expect(clawbackStored('Whole')).toBe('whole')
    expect(clawbackStored('2,500.00')).toBe('2500.00')
    expect(clawbackStored('later')).toBe('later')
  })
})

describe('the grant clawback field in Croatian', () => {
  it('shows the Croatian word and amounts grouped with a decimal comma, as the money fields above it do', async () => {
    const { clawbackShown } = await fieldIn('hr')
    expect(clawbackShown('whole')).toBe('cijeli')
    expect(clawbackShown('2500.00')).toBe('2.500,00')
    expect(clawbackShown('')).toBe('')
  })

  it('stores the keyword for the Croatian word and a stored amount for a Croatian amount', async () => {
    const { clawbackStored } = await fieldIn('hr')
    expect(clawbackStored('cijeli')).toBe('whole')
    expect(clawbackStored(' Cijeli ')).toBe('whole')
    expect(clawbackStored('2.500,00')).toBe('2500.00')
    expect(clawbackStored('2500,5')).toBe('2500.50')
  })

  it('keeps text that is neither so the tab reading refuses it', async () => {
    const { clawbackStored } = await fieldIn('hr')
    expect(clawbackStored('whole')).toBe('whole')
    expect(clawbackStored('nesto')).toBe('nesto')
  })
})
