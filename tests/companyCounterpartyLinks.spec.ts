import { describe, expect, it } from 'vitest'

import { COMPANY_COUNTERPARTY_ROUTE, counterpartyGroupLink } from '../src/apps/company/counterparties/presentation/counterpartyLinks'
import { pathOf, queryOf } from './fixtures/routeLinks'

describe("the page a group of a counterparty's rows opens", () => {
  it("opens the counterparty's page by the key the group names, a card merchant's folded name included", () => {
    const link = counterpartyGroupLink({ counterparty: 'name:HARDWARE STORE' })

    expect(link).not.toBeNull()
    expect(pathOf(link!)).toBe(COMPANY_COUNTERPARTY_ROUTE)
    expect(queryOf(link!)).toEqual({ counterparty: 'name:HARDWARE STORE' })
  })

  it('opens nothing for a group whose rows name no counterparty', () => {
    expect(counterpartyGroupLink({ counterparty: null })).toBeNull()
  })
})
