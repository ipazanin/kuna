import { describe, expect, it } from 'vitest'

import { civilDate } from '../src/shared/calendar/civilDate'
import { daysShown } from '../src/shared/ui/tableDays'

const sixth = civilDate(2026, 10, 6)
const fifth = civilDate(2026, 10, 5)
const fourth = civilDate(2026, 10, 4)

describe('daysShown', () => {
  it('shows the day only on the first row of a day', () => {
    expect(daysShown([sixth, sixth, fifth, fifth, fifth, fourth])).toEqual([true, false, true, false, false, true])
  })

  it('shows the day again on the first row under each heading', () => {
    expect(daysShown([null, sixth, sixth, null, sixth, fifth])).toEqual([false, true, false, false, true, true])
  })

  it('shows the day again under each heading when the groups are oldest first', () => {
    expect(daysShown([null, fourth, fourth, fifth, null, fifth, sixth, sixth])).toEqual([false, true, false, true, false, true, true, false])
  })

  it('has the row after a row with dated lines under it follow the day of its last line', () => {
    expect(daysShown([sixth, { day: sixth, lastLine: fifth }, fifth, fourth])).toEqual([true, false, false, true])
    expect(daysShown([{ day: sixth, lastLine: fifth }, sixth])).toEqual([true, true])
  })
})
