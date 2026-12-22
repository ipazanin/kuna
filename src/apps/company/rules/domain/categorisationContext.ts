import type { CategorisationContext } from './companyFacts'
import type { Settings } from '../../settings/domain/settings'
import { cardSettlementAccounts } from '../../settings/domain/cardSettlementAccounts'
import type { Account, Client } from '../../workbook/domain/workbook'

/** The context a workbook gives the rules: its own IBANs and currencies, its clients' IBANs, and the card settlement accounts from its settings. */
export function categorisationContextOf(workbook: {
  readonly accounts: readonly Account[]
  readonly clients: readonly Client[]
  readonly settings: Pick<Settings, 'currency' | 'cardSettlementIbans'>
}): CategorisationContext {
  return {
    ownIbans: new Set(workbook.accounts.map((account) => account.iban).filter((iban) => iban !== '')),
    clientIbans: new Set(workbook.clients.flatMap((client) => client.ibans)),
    cardSettlementIbans: cardSettlementAccounts(workbook.settings),
    accountCurrencies: new Map(workbook.accounts.filter((account) => account.currency !== '').map((account) => [account.slug, account.currency.toUpperCase()])),
    defaultCurrency: workbook.settings.currency.toUpperCase(),
  }
}
