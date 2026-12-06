import { vendorOfKey } from '../prices/domain/pricesFile'
import type { FailureReason, PriceFailure, PricesFile } from '../prices/domain/pricesFile'
import { keyTestFields } from '../../../shared/app/outsideServices'
import type { OutsideService } from '../../../shared/app/outsideServices'
import type { LastKeyTest } from '../../../shared/secrets/domain/lastKeyTest'

/** What a price vendor is to the reader: its registry entry's facts and what this browser holds for it, never the key. */
export interface VendorStanding {
  readonly id: string
  readonly name: string
  readonly needsKey: boolean
  readonly perDay: number | null
  readonly keyKept: boolean
  readonly keyTest: LastKeyTest | null
  readonly requestsToday: number
}

/** The IBKR mail reader as the page holds it. */
export interface MailReaderStanding {
  readonly on: boolean
  /** ISO time of the last sync that read the mail, or null before one. */
  readonly readAt: string | null
  readonly stopped: boolean
}

function reasonCounts(failures: readonly PriceFailure[]): string {
  const counts = new Map<FailureReason, number>()
  failures.forEach(({ reason }) => counts.set(reason, (counts.get(reason) ?? 0) + 1))
  return [...counts].map(([reason, count]) => `${reason} ${count}`).join(', ')
}

/** Each price vendor with whether its key is kept and what its last Test said, its requests today, when it last answered and what the last fetch got from it. */
export function priceVendorServices(vendors: readonly VendorStanding[], prices: PricesFile | null): readonly OutsideService[] {
  return vendors.map((vendor): OutsideService => {
    const failures = (prices?.failures ?? []).filter(({ series }) => vendorOfKey(series) === vendor.id)
    const missingKey = vendor.needsKey && !vendor.keyKept
    const keyRefused = vendor.keyTest?.outcome === 'refused'
    const lastAnswered = prices?.answered[vendor.id] ?? null
    return {
      id: vendor.id,
      name: vendor.name,
      kind: 'price-vendor',
      state: missingKey ? 'no-key' : failures.length > 0 || keyRefused ? 'last-run-failed' : 'ready',
      keyKept: vendor.needsKey ? vendor.keyKept : null,
      ...keyTestFields(vendor.keyTest),
      lastAnswered,
      endsOn: null,
      requestsToday: vendor.requestsToday,
      dailyLimit: vendor.perDay,
      detail: failures.length > 0 ? `last fetch got nothing for ${reasonCounts(failures)}` : lastAnswered === null ? 'never asked' : '',
    }
  })
}

/** The IBKR report mail, when the books hold a reader for it. */
export function mailReaderServices(reader: MailReaderStanding | null): readonly OutsideService[] {
  if (reader === null) return []
  return [
    {
      id: 'ibkr-mail',
      name: 'IBKR report by mail',
      kind: 'mail-reader',
      state: !reader.on ? 'off' : reader.stopped ? 'last-run-failed' : 'ready',
      keyKept: null,
      keyTest: null,
      keyTestedAt: null,
      lastAnswered: reader.readAt,
      endsOn: null,
      requestsToday: null,
      dailyLimit: null,
      detail: '',
    },
  ]
}
