// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'

import { repeatedDaysOnScreen } from '../scripts/support/daysOnce.mjs'

const TABLE = '[data-testid="list"] table'

function shown(day: string): string {
  return `<tr><td><span>${day}</span></td><th>Payee</th></tr>`
}

function hidden(day: string): string {
  return `<tr><td><span class="sr-only">${day}</span></td><th>Payee</th></tr>`
}

function heading(name: string): string {
  return `<tr><td colspan="2">${name}</td></tr>`
}

const SPACER = '<tr><td colspan="2"></td></tr>'

function problems(rows: string[], required = true): string[] {
  document.body.innerHTML = `<div data-testid="list"><table><tbody>${rows.join('')}</tbody></table></div>`
  return repeatedDaysOnScreen(TABLE, required)
}

afterEach(() => {
  document.body.innerHTML = ''
})

describe('the days-once check', () => {
  it('fails when no table matches and the table must show', () => {
    document.body.innerHTML = '<div data-testid="other"><table><tbody></tbody></table></div>'
    expect(repeatedDaysOnScreen(TABLE, true)).toEqual([`no table matches ${TABLE}, so no day was checked`])
  })

  it('passes when no table matches where the table may not show', () => {
    expect(repeatedDaysOnScreen(TABLE, false)).toEqual([])
  })

  it('fails when the table shows no row with a day', () => {
    expect(problems([heading('Office'), '<tr><td></td><th>Part</th></tr>'])).toEqual([`the table at ${TABLE} shows no row with a day, so no day was checked`])
  })

  it('passes a day shown on its first row only', () => {
    expect(problems([shown('6 Oct'), hidden('6 Oct'), shown('5 Oct')])).toEqual([])
  })

  it('fails a day shown on two rows in a row', () => {
    expect(problems([shown('6 Oct'), shown('6 Oct')])).toEqual(['the table in date order shows "6 Oct" on two rows in a row, though only the first row of a day shows it'])
  })

  it('fails a row that hides a day other than the one above it', () => {
    expect(problems([shown('6 Oct'), hidden('5 Oct')])).toEqual(['a row of the table in date order hides its day "5 Oct" under "6 Oct", so it reads as another day'])
  })

  it('starts the days again under a heading', () => {
    expect(problems([heading('Office'), shown('6 Oct'), heading('Travel'), shown('6 Oct')])).toEqual([])
    expect(problems([shown('6 Oct'), heading('Travel'), hidden('6 Oct')])).toEqual(['a row of the table in date order hides its day "6 Oct" under a heading, so it reads as another day'])
  })

  it('reads no day above a hidden one after a spacer', () => {
    expect(problems([SPACER, hidden('6 Oct'), shown('5 Oct')])).toEqual([])
  })
})
