import { words } from './words'
import { ruleAssets } from '../../links/application/assetTargets'
import { loanTargets } from '../../links/application/loanRecords'
import { paidLoansIn, sameRecord } from '../../links/domain/linkTarget'
import type { SpendingRule } from '../../workbook/domain/spendingRule'

/**
 * Where a rule's rows go besides its category, as its row on Rules and its page say it: the asset they are linked to, the loan
 * they pay, or the cash account a withdrawal goes to. Null for a rule that only files.
 */
export function ruleGoesTo({ withdrawal, link }: Pick<SpendingRule, 'withdrawal' | 'link'>, accountName: (id: string) => string): string | null {
  if (link !== null) {
    const assets = ruleAssets()
    if (assets.apps.includes(link.app)) {
      const asset = assets.targets.find((target) => target.kind === 'asset' && sameRecord(target.link, link))
      return asset?.kind === 'asset' ? words.rules.linksAsset(asset.name) : words.rules.assetUnknown
    }
    const targets = loanTargets()
    if (targets === null || typeof targets === 'string') return words.rules.paysUnread
    const loan = paidLoansIn(targets).find((paid) => sameRecord(paid.link, link))
    return loan === undefined ? words.rules.paysGone : words.rules.paysLoan(loan.loanName)
  }
  if (withdrawal === null) return null
  const named = withdrawal.cashAccount === null ? '' : accountName(withdrawal.cashAccount)
  return named === '' ? words.rules.withdrawalByCurrency : words.rules.withdrawalTo(named)
}
