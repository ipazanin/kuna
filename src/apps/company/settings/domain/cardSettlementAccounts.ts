import type { Settings } from './settings'

/** The bank accounts a card purchase settles against, as the set every counterparty and rule lookup reads. */
export function cardSettlementAccounts(settings: Pick<Settings, 'cardSettlementIbans'>): ReadonlySet<string> {
  return new Set(settings.cardSettlementIbans)
}
