import type { PriceVendor, VendorFetch } from './priceVendor'
import type { FailureReason } from '../domain/pricesFile'
import { addDays } from '../../../../shared/calendar/civilDate'
import type { CivilDate } from '../../../../shared/calendar/civilDate'
import type { KeyTestOutcome } from '../../../../shared/secrets/domain/lastKeyTest'

export type VendorTest = { readonly kind: 'works' } | { readonly kind: 'failed'; readonly reason: FailureReason }

/** What a vendor's Test says of its key: a refusal is the vendor's answer, and any other failure leaves the key untold. */
export function keyOutcomeOf(test: VendorTest): KeyTestOutcome {
  return test.kind === 'works' ? 'works' : test.reason === 'refused' ? 'refused' : 'failed'
}

/** Asks the vendor once, with the key, for the last week of its test symbol or for a vendor of facts its profile, to say whether the key works. */
export async function testVendor(vendor: PriceVendor, fetch: VendorFetch, key: string | null, today: CivilDate): Promise<VendorTest> {
  if (vendor.needsKey && key === null) {
    return { kind: 'failed', reason: 'no-key' }
  }
  const fetched = vendor.prices === 'facts' ? await vendor.profile(fetch, key, { isin: null, symbol: vendor.testSymbol }) : await vendor.closes(fetch, key, vendor.testSymbol, addDays(today, -7))
  return fetched.kind === 'failed' ? fetched : { kind: 'works' }
}
