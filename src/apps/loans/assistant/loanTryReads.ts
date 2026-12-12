import type { RecordKind } from '../../../shared/storage/domain/recordKind'

/**
 * A try saved on a bank loan, which the chat reads as a kind apart from the offers, since it shows on its loan's page and
 * an offer has a page of its own. The file keeps both as scenarios.
 */
export const LOAN_TRY_READS = {
  name: 'loan-try',
  noun: {
    en: { one: 'saved try', many: 'saved tries', article: 'a' },
    hr: { one: 'spremljeni pokušaj', of: 'spremljenog pokušaja', few: 'spremljena pokušaja', other: 'spremljenih pokušaja', gender: 'masculine' },
  },
} as const satisfies Pick<RecordKind, 'name' | 'noun'>
