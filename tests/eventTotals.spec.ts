import { describe, expect, it } from 'vitest'

import { eventMembership } from '../src/apps/spending/events/domain/eventMembership'
import { eventProblem } from '../src/apps/spending/events/domain/events'
import { eventSplit, eventTotals } from '../src/apps/spending/events/domain/eventTotals'
import { countedRows } from '../src/apps/spending/analytics/domain/countedRow'
import { BY_DAYS, OUT_OF_EVENTS } from '../src/apps/spending/workbook/domain/event'
import type { EventChoice, SpendingEvent } from '../src/apps/spending/workbook/domain/event'
import { EVENT_RECORDS } from '../src/apps/spending/workbook/domain/spendingKinds'
import type { Transaction } from '../src/apps/spending/workbook/domain/transaction'
import type { TransactionItem } from '../src/apps/spending/workbook/domain/transactionItem'
import { recordIdOf } from '../src/shared/storage/domain/recordId'
import { civil, euros } from './fixtures/ledger'
import { ACCOUNTS, CATEGORIES, OTP, RATES, REVOLUT_USD, category, row, wholeItems } from './fixtures/spending'

const event = (key: string, name: string, from: string, to: string): SpendingEvent => ({ id: recordIdOf(EVENT_RECORDS, key), name, days: { from: civil(from), to: civil(to) } })

const PRAGUE = event('prague', 'Prague', '2026-10-10', '2026-10-14')
const SUMMER = event('summer', 'Autumn holidays', '2026-10-01', '2026-10-31')

const chosen = (entry: Transaction, choice: EventChoice): TransactionItem => ({ ...wholeItems([entry])[0]!, event: choice })

describe("an event's days", () => {
  it('need a name and a last day on or after the first', () => {
    expect(eventProblem('  ', PRAGUE.days)).toBe('blank')
    expect(eventProblem('Prague', { from: civil('2026-10-14'), to: civil('2026-10-10') })).toBe('ends-before')
    expect(eventProblem('Prague', { from: civil('2026-10-14'), to: civil('2026-10-14') })).toBeNull()
  })
})

describe('which event a part is in', () => {
  const eventOf = eventMembership([SUMMER, PRAGUE])
  const byDays: Pick<TransactionItem, 'event'> = { event: BY_DAYS }

  it('is the event over its day on its last day, and none the day after', () => {
    const only = eventMembership([PRAGUE])
    expect(only(byDays, civil('2026-10-14'), 'spending')).toBe(PRAGUE.id)
    expect(only(byDays, civil('2026-10-15'), 'spending')).toBeNull()
  })

  it('is the shorter of two events over its day, and the one that starts later when they are as long', () => {
    expect(eventOf(byDays, civil('2026-10-12'), 'spending')).toBe(PRAGUE.id)
    expect(eventOf(byDays, civil('2026-10-20'), 'spending')).toBe(SUMMER.id)
    const later = event('vienna', 'Vienna', '2026-10-12', '2026-10-16')
    expect(eventMembership([PRAGUE, later])(byDays, civil('2026-10-13'), 'spending')).toBe(later.id)
  })

  it('is none for a transfer or income on its days, unless put in by hand', () => {
    expect(eventOf(byDays, civil('2026-10-12'), 'nowhere')).toBeNull()
    expect(eventOf(byDays, civil('2026-10-12'), 'income')).toBeNull()
    expect(eventOf({ event: PRAGUE.id }, civil('2026-09-12'), 'nowhere')).toBe(PRAGUE.id)
  })

  it('is none for a part taken out, also of an event made later over its day', () => {
    expect(eventOf({ event: OUT_OF_EVENTS }, civil('2026-10-12'), 'spending')).toBeNull()
    expect(eventMembership([SUMMER, PRAGUE, event('later', 'Later', '2026-10-12', '2026-10-12')])({ event: OUT_OF_EVENTS }, civil('2026-10-12'), 'spending')).toBeNull()
  })

  it('goes by its day when it names an event the file lacks', () => {
    expect(eventOf({ event: recordIdOf(EVENT_RECORDS, 'gone') }, civil('2026-10-12'), 'spending')).toBe(PRAGUE.id)
  })
})

describe("an event's totals", () => {
  // The hotel's 324 USD is 300 EUR at the 1.08 of 10 October.
  const hotel = row(REVOLUT_USD, '2026-10-10', -324, 'Travel/Accommodation')
  const dinners = row(OTP, '2026-10-12', -120, 'Food/Eating out')
  const paidBack = row(OTP, '2026-10-14', 60, 'Food/Eating out')
  const salary = row(OTP, '2026-10-12', 2_400, 'Income/Salary')
  const flight = row(OTP, '2026-09-02', -150, 'Travel/Travel tickets and car hire')
  const streaming = row(OTP, '2026-10-11', -13.99, 'Leisure/Streaming and apps')
  const fuel = row(OTP, '2026-10-20', -50, 'Transport/Fuel')
  const transactions = [flight, hotel, streaming, dinners, salary, paidBack, fuel]
  const items = [chosen(flight, PRAGUE.id), ...wholeItems([hotel, dinners, salary, paidBack, fuel]), chosen(streaming, OUT_OF_EVENTS)]
  const totals = (events: readonly SpendingEvent[]) => eventTotals(countedRows({ sharedCosts: [], accounts: ACCOUNTS, transactions, items }, RATES), CATEGORIES, events)

  it('count as the month counts, in euros at the rate of each row, with a refund lowering its group and a part put in or taken out by hand', () => {
    const [prague] = totals([PRAGUE])

    // 150 flight + 300 hotel + 120 dinners - 60 paid back. The salary on its days and the subscription taken out count nowhere.
    expect(prague!.spent).toBe(euros(510))
    expect(prague!.groups).toEqual([
      { group: category('Travel').id, spent: euros(450) },
      { group: category('Food').id, spent: euros(60) },
    ])
    expect([prague!.income, prague!.rows, prague!.latest, prague!.unrated]).toEqual([euros(0), 4, civil('2026-10-14'), 0])
  })

  it('move with new days and with no write to the rows, newest first by first day', () => {
    const moved = { ...PRAGUE, days: { from: civil('2026-10-12'), to: civil('2026-10-20') } }

    expect(totals([SUMMER, moved]).map((one) => [one.event.name, one.spent])).toEqual([
      ['Prague', euros(260)],
      ['Autumn holidays', euros(300)],
    ])
  })
})

describe("an event's split by payee", () => {
  // The hotel's 324 USD is 300 EUR at the 1.08 of 10 October.
  const hotel = row(REVOLUT_USD, '2026-10-10', -324, 'Travel/Accommodation', { payee: 'Hotel Old Town' })
  const dinner = row(OTP, '2026-10-11', -80, 'Food/Eating out', { payee: 'Beer hall' })
  const secondDinner = row(OTP, '2026-10-12', -40, 'Food/Eating out', { payee: 'BEER HALL' })
  const refund = row(OTP, '2026-10-13', 30, 'Food/Eating out', { payee: 'Beer hall' })
  const kiosk = row(OTP, '2026-10-12', -5, 'Food/Eating out')
  const flight = row(OTP, '2026-09-02', -150, 'Travel/Travel tickets and car hire', { payee: 'Airline' })
  const before = row(OTP, '2026-10-01', -60, 'Food/Eating out', { payee: 'Beer hall' })
  const salary = row(OTP, '2026-10-12', 2_400, 'Income/Salary', { payee: 'Employer' })
  const transactions = [flight, before, hotel, dinner, secondDinner, kiosk, salary, refund]
  const items = [chosen(flight, PRAGUE.id), ...wholeItems([before, hotel, dinner, secondDinner, kiosk, salary, refund])]
  const rows = countedRows({ sharedCosts: [], accounts: ACCOUNTS, transactions, items }, RATES)

  it('counts each payee over the parts in the event alone, as the event counts them, and a part with no payee under none', () => {
    const split = eventSplit(rows, CATEGORIES, { payees: [] }, [PRAGUE], PRAGUE)

    expect(split.totals).toEqual(eventTotals(rows, CATEGORIES, [PRAGUE])[0])
    // The beer hall's 80 + 40 - 30 on Prague's days, not the 60 before them. The salary on its days counts in no event.
    expect(split.payees.map((payee) => [payee.name, payee.spent, payee.rows])).toEqual([
      ['Airline', euros(150), 1],
      ['Beer hall', euros(90), 3],
      ['Hotel Old Town', euros(300), 1],
    ])
    // 150 + 90 + 300 by payee, and the kiosk's 5 with no payee.
    expect(split.totals.spent).toBe(euros(545))
  })

  it('counts each category as the event counts its groups, leaving out those with nothing spent', () => {
    const split = eventSplit(rows, CATEGORIES, { payees: [] }, [PRAGUE], PRAGUE)

    // Eating out is 80 + 40 + 5 - 30 on Prague's days.
    expect([...split.byCategory]).toEqual([
      [category('Food/Eating out').id, euros(95)],
      [category('Travel/Accommodation').id, euros(300)],
      [category('Travel/Travel tickets and car hire').id, euros(150)],
    ])
  })

  it("counts every day of the event, a quiet one too, and the day before it of the flight put in by hand, adding up to the event's figures", () => {
    const split = eventSplit(rows, CATEGORIES, { payees: [] }, [PRAGUE], PRAGUE)

    expect(split.days.map((day) => [day.day, day.spent, day.rows])).toEqual([
      [civil('2026-09-02'), euros(150), 1],
      [civil('2026-10-10'), euros(300), 1],
      [civil('2026-10-11'), euros(80), 1],
      [civil('2026-10-12'), euros(45), 2],
      [civil('2026-10-13'), euros(-30), 1],
      [civil('2026-10-14'), euros(0), 0],
    ])
    expect(split.days[3]!.groups).toEqual([{ group: category('Food').id, spent: euros(45) }])
    expect(split.days.reduce((sum, day) => sum + day.spent, 0)).toBe(split.totals.spent)
  })
})
