import { describe, expect, it } from 'vitest'

import { COMPANY_COUNTERPARTY_ROUTE, counterpartyGroupLink } from '../src/apps/company/counterparties/presentation/counterpartyLinks'
import { decodeFilters } from '../src/apps/company/filters/domain/filterQuery'
import { pathOf, queryOf } from './fixtures/routeLinks'

const SUPPLIER_IBAN = 'XX66FAKE0000000001'
const SETTLEMENT_IBAN = 'XX93FAKE0000000098'

describe("the page a group of a counterparty's rows opens", () => {
  it("opens the counterparty's page by its IBAN when the rows carry one", () => {
    const link = counterpartyGroupLink({ name: 'Paper shop', iban: SUPPLIER_IBAN, rows: [{ counterparty: 'Paper shop d.o.o.', counterpartyIban: SUPPLIER_IBAN }] })

    expect(pathOf(link)).toBe(COMPANY_COUNTERPARTY_ROUTE)
    expect(queryOf(link)).toEqual({ counterparty: `iban:${SUPPLIER_IBAN}` })
  })

  it("opens the counterparty's page by its folded name when the rows carry no IBAN", () => {
    const link = counterpartyGroupLink({ name: 'Corner Café', iban: '', rows: [{ counterparty: 'Corner Café · March rent', counterpartyIban: '' }] })

    expect(pathOf(link)).toBe(COMPANY_COUNTERPARTY_ROUTE)
    expect(queryOf(link)).toEqual({ counterparty: 'name:CORNER CAFE' })
  })

  it("opens Transactions over every month searched for a card merchant's name, since the merchant's rows carry the bank's settlement IBAN", () => {
    const link = counterpartyGroupLink({
      name: 'Hardware store',
      iban: '',
      rows: [
        { counterparty: 'Example Bank · Hardware store', counterpartyIban: SETTLEMENT_IBAN },
        { counterparty: 'Example Bank · Hardware store', counterpartyIban: SETTLEMENT_IBAN },
      ],
    })

    expect(pathOf(link)).toBe('/company/transactions')
    expect(decodeFilters(queryOf(link))).toMatchObject({ period: { preset: 'all' }, text: 'Hardware store', categories: [], counterparties: [] })
  })
})
