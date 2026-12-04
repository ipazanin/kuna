import type { InvestmentPeriod } from '../../workbook/domain/investmentAccount'
import { words } from '../../settings/presentation/words'
import { dayLabel } from '../../../../shared/calendar/dayLabel'

/** Where one period's rows come from, from its day. */
function periodLine(period: InvestmentPeriod): string {
  const from = period.from === null ? null : dayLabel(period.from)
  if (period.source === 'mail') return words.accounts.fromMail(from ?? '')
  if (period.source === 'provider-file') return from === null ? words.accounts.uploads : words.accounts.uploadsFrom(from)
  return from === null ? words.accounts.byHand : words.accounts.byHandFrom(from)
}

/** Where an account's rows come from, each period in order, and that the mail's reader is off while the mail fills a period. */
export function intakeLine(periods: readonly InvestmentPeriod[], readerOn: boolean): string {
  const mailed = periods.some((period) => period.source === 'mail')
  return [...periods.map(periodLine), ...(mailed && !readerOn ? [words.accounts.readerOff] : [])].join(', ')
}
