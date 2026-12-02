import { describe, expect, it } from 'vitest'

import type { CountedHubPart, HubFigures } from '../src/shared/app/appContribution'
import { personalNet } from '../src/shared/app/personalNet'
import type { PersonalApp } from '../src/shared/app/personalNet'
import { euros } from './fixtures/ledger'

const investments: PersonalApp = {
  name: 'Investments',
  notSetUp: false,
  currency: 'EUR',
  figures: {
    parts: [{ key: 'investments value', label: 'Investments value', cents: euros(40000), side: 'has', caption: null, to: '/investments' }],
    leavesOut: ['1 holding without a price'],
    notes: [],
  },
}

const loansFigures: HubFigures<CountedHubPart> = {
  parts: [
    { key: 'owed to you', label: 'Owed to you', cents: euros(500), side: 'has', caption: null, to: '/loans' },
    { key: 'you owe in all', label: 'You owe in all', cents: euros(95000), side: 'owes', caption: 'Next €650.00: On 15 Dec, Example house loan', to: '/loans' },
  ],
  leavesOut: [],
  notes: [],
}

function loans(figures: PersonalApp['figures'], notSetUp = false): PersonalApp {
  return { name: 'Loans', notSetUp, currency: 'EUR', figures }
}

const assets: PersonalApp = {
  name: 'Assets',
  notSetUp: false,
  currency: 'EUR',
  figures: { parts: [{ key: 'assets value', label: 'Assets value', cents: euros(256_254.8), side: 'has', caption: '€88,884.80 yours after the Home loan', to: '/assets' }], leavesOut: [], notes: [] },
}

const withHomeLoan = loans({ parts: [loansFigures.parts[0]!, { ...loansFigures.parts[1]!, cents: euros(150_000) }], leavesOut: [], notes: [] })

describe('Net worth', () => {
  it('adds what you have and takes off what you owe', () => {
    // 40,000.00 + 500.00 − 95,000.00.
    expect(personalNet([loans(loansFigures), investments])).toEqual({ sum: { state: 'ready', cents: euros(-54500) }, notSetUp: [], leavesOut: ['1 holding without a price'], notes: [] })
  })

  it('keeps an app’s other lines apart from what the sum leaves out', () => {
    const late: PersonalApp = { ...investments, figures: { parts: [], leavesOut: ['1 holding without a price'], notes: ['2 holdings at a late price'] } }

    expect(personalNet([late, loans(loansFigures)])).toMatchObject({ leavesOut: ['1 holding without a price'], notes: ['2 holdings at a late price'] })
  })

  it("adds the assets' whole value, and leaves what is yours after the loan as a caption that changes nothing", () => {
    // 40,000.00 + 500.00 + 256,254.80 − 150,000.00.
    expect(personalNet([withHomeLoan, investments, assets]).sum).toEqual({ state: 'ready', cents: euros(146_754.8) })
  })

  it("adds Spending's bank and cash to the other three apps, as the Net worth example reads it", () => {
    const spending: PersonalApp = {
      name: 'Spending',
      notSetUp: false,
      currency: 'EUR',
      figures: { parts: [{ key: 'bank and cash', label: 'Bank and cash', cents: euros(2_390.46), side: 'has', caption: 'Across 4 accounts', to: '/spending/accounts' }], leavesOut: [], notes: [] },
    }

    // 40,000.00 + 500.00 + 256,254.80 + 2,390.46 − 150,000.00.
    expect(personalNet([withHomeLoan, investments, assets, spending]).sum).toEqual({ state: 'ready', cents: euros(149_145.26) })
  })

  it("takes an overdrawn account off, and lists Spending's note of a foreign account the rates did not convert", () => {
    const spending: PersonalApp = {
      name: 'Spending',
      notSetUp: false,
      currency: 'EUR',
      figures: {
        parts: [
          { key: 'bank and cash', label: 'Bank and cash', cents: euros(2_234.5), side: 'has', caption: 'Across 3 accounts', to: '/spending/accounts' },
          { key: 'overdrawn', label: 'Overdrawn', cents: euros(30), side: 'owes', caption: null, to: '/spending/accounts' },
        ],
        leavesOut: ['1 account in another currency, since the ECB rates did not load'],
        notes: [],
      },
    }

    // 40,000.00 + 2,234.50 − 30.00.
    expect(personalNet([investments, spending])).toEqual({
      sum: { state: 'ready', cents: euros(42_204.5) },
      notSetUp: [],
      leavesOut: ['1 holding without a price', '1 account in another currency, since the ECB rates did not load'],
      notes: [],
    })
  })

  it('counts an app not set up as nothing and names it', () => {
    const notSetUp = loans(null, true)

    expect(personalNet([notSetUp, investments])).toEqual({ sum: { state: 'ready', cents: euros(40000) }, notSetUp: [notSetUp], leavesOut: ['1 holding without a price'], notes: [] })
  })

  it('has nothing to add up while no app is set up', () => {
    const loansNotSetUp = loans(null, true)
    const investmentsNotSetUp = { ...investments, notSetUp: true, figures: null }

    expect(personalNet([loansNotSetUp, investmentsNotSetUp])).toEqual({ sum: { state: 'nothing' }, notSetUp: [loansNotSetUp, investmentsNotSetUp], leavesOut: [], notes: [] })
  })

  it('waits while an app is opening', () => {
    expect(personalNet([loans('opening'), investments]).sum).toEqual({ state: 'opening' })
  })

  it('holds the sum back when an app failed to open, and names it', () => {
    const failed = loans('failed')

    expect(personalNet([failed, investments]).sum).toEqual({ state: 'failed', apps: [failed] })
  })

  it('refuses to add up apps that keep different currencies', () => {
    expect(personalNet([{ ...loans(loansFigures), currency: 'USD' }, investments]).sum).toEqual({ state: 'currencies' })
  })
})
