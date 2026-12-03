import { afterEach, describe, expect, it, vi } from 'vitest'

import { daySpanInText } from '../src/shared/calendar/dayLabel'
import { monthSpanInText } from '../src/shared/calendar/monthSpanInText'
import { monthKey } from '../src/shared/calendar/monthKey'
import { civil } from './fixtures/ledger'

const days = (from: string, to: string) => ({ from: civil(from), to: civil(to) })

afterEach(() => {
  vi.doUnmock('../src/shared/text/language')
})

async function inCroatian(): Promise<{ daySpanInText: typeof daySpanInText; monthSpanInText: typeof monthSpanInText }> {
  vi.resetModules()
  vi.doMock('../src/shared/text/language', () => ({ language: 'hr', intlLocale: 'hr-HR' }))
  const calendar = await import('../src/shared/calendar/dayLabel')
  const months = await import('../src/shared/calendar/monthSpanInText')
  return { daySpanInText: calendar.daySpanInText, monthSpanInText: months.monthSpanInText }
}

describe('a span of days worded from X to Y', () => {
  it('names a shared year once, and a shared month too', () => {
    expect(daySpanInText(days('2026-03-03', '2026-06-30'))).toBe('from 3 Mar to 30 Jun 2026')
    expect(daySpanInText(days('2026-11-13', '2026-11-17'))).toBe('from 13 to 17 Nov 2026')
  })

  it('names both years across years, and both whole days for one day', () => {
    expect(daySpanInText(days('2026-12-30', '2027-01-02'))).toBe('from 30 Dec 2026 to 2 Jan 2027')
    expect(daySpanInText(days('2026-11-13', '2026-11-13'))).toBe('from 13 Nov 2026 to 13 Nov 2026')
  })

  it('puts each Croatian month in the genitive and names a shared year once', async () => {
    const { daySpanInText: croatian } = await inCroatian()

    expect(croatian(days('2026-03-03', '2026-06-30'))).toBe('od 3. ožujka do 30. lipnja 2026.')
    expect(croatian(days('2026-11-13', '2026-11-17'))).toBe('od 13. do 17. studenoga 2026.')
    expect(croatian(days('2026-12-30', '2027-01-02'))).toBe('od 30. prosinca 2026. do 2. siječnja 2027.')
  })
})

describe('a span of months worded from X to Y', () => {
  it('names a shared year once', () => {
    expect(monthSpanInText(monthKey(2026, 1), monthKey(2026, 6))).toBe('from Jan to Jun 2026')
    expect(monthSpanInText(monthKey(2025, 11), monthKey(2026, 2))).toBe('from Nov 2025 to Feb 2026')
    expect(monthSpanInText(monthKey(2026, 3), monthKey(2026, 3))).toBe('from Mar 2026 to Mar 2026')
  })

  it('puts each Croatian month in the genitive', async () => {
    const { monthSpanInText: croatian } = await inCroatian()

    expect(croatian(monthKey(2026, 1), monthKey(2026, 6))).toBe('od siječnja do lipnja 2026.')
    expect(croatian(monthKey(2025, 11), monthKey(2026, 2))).toBe('od studenoga 2025. do veljače 2026.')
  })
})
