import { readableKind } from './assistantReader'
import type { ReadableKind } from './assistantReader'
import { words } from './words'
import type { CivilDate } from '../calendar/civilDate'
import { EURO } from '../money/currencyCode'
import type { FieldDocs } from '../privacy/domain/exposure'
import type { KeyTestOutcome, LastKeyTest } from '../secrets/domain/lastKeyTest'
import type { RecordKind } from '../storage/domain/recordKind'

/** What an outside service is to Kuna, which tells a reader which fields can hold a value. */
export type ServiceKind = 'price-vendor' | 'bank-sync' | 'bank-link' | 'google' | 'mail-reader' | 'ai-company'

/** How a service stands, by what Kuna holds and was told. `ready` means nothing is missing or refused, not that a Test passed. */
export type ServiceState = 'ready' | 'not-set-up' | 'no-key' | 'link-ending' | 'link-ended' | 'last-run-failed' | 'signed-out' | 'off'

/** One outside service of an app as the chat reads it. It holds whether a key is kept and never the key, a token or a session. */
export interface OutsideService {
  readonly id: string
  readonly name: string
  readonly kind: ServiceKind
  readonly state: ServiceState
  /** Whether this browser keeps the key the service needs, or null for a service with none. */
  readonly keyKept: boolean | null
  /** What the last Test of the kept key said on this device, or null when none ran since the key was kept or the service needs none. */
  readonly keyTest: KeyTestOutcome | null
  /** When that Test ran, as an ISO time, or null. */
  readonly keyTestedAt: string | null
  /** When the service last answered, as an ISO time, or null where Kuna keeps none. */
  readonly lastAnswered: string | null
  /** The day a bank link runs out, or null for a service with none. */
  readonly endsOn: CivilDate | null
  readonly requestsToday: number | null
  readonly dailyLimit: number | null
  /** What else Kuna knows, in its own fixed words, such as the reasons the last fetch got nothing, or empty. */
  readonly detail: string
}

export const OUTSIDE_SERVICES: Pick<RecordKind<OutsideService>, 'name' | 'noun'> = {
  name: 'outside-service',
  noun: {
    en: { one: 'outside service', many: 'outside services', article: 'an' },
    hr: { one: 'vanjska usluga', of: 'vanjske usluge', few: 'vanjske usluge', other: 'vanjskih usluga', gender: 'feminine' },
  },
}

const OUTSIDE_SERVICE_FIELDS: FieldDocs<OutsideService> = {
  id: { exposure: 'plain', meaning: 'The service.' },
  name: { exposure: 'plain', meaning: 'Its name, such as a price vendor, a bank at Enable Banking, Google or an AI company.' },
  kind: { exposure: 'plain', meaning: 'price-vendor, bank-sync, bank-link, google, mail-reader or ai-company.' },
  state: {
    exposure: 'plain',
    meaning:
      'ready when nothing is missing or refused, not-set-up, no-key when the key it needs is not kept in this browser, link-ending within 14 days of the end, link-ended, last-run-failed when its last fetch or read got a refusal or an error, or for a price vendor or an AI company when the last Test of its kept key was refused, signed-out, or off when the owner switched it off. ready does not mean a key was tested, which keyTest says.',
  },
  keyKept: { exposure: 'plain', meaning: 'Whether this browser keeps the key the service needs, or null where it needs none. The key itself never leaves.' },
  keyTest: {
    exposure: 'plain',
    meaning:
      "What the owner's last Test of the kept key said in this browser: works, refused when the service turned the key down, or failed when the Test could not tell, as when offline. null when the key was not tested since it was kept, or the service needs none.",
  },
  keyTestedAt: { exposure: 'plain', meaning: 'When that Test ran, as an ISO time, or null.' },
  lastAnswered: {
    exposure: 'plain',
    meaning: 'When it last answered, as an ISO time, or null where Kuna keeps none. A price vendor shows when a fetch it last answered started, and null where it was never asked or never answered.',
  },
  endsOn: { exposure: 'plain', meaning: 'The day a bank link runs out, or null.' },
  requestsToday: { exposure: 'plain', meaning: "This browser's requests to a price vendor on the UTC day, or null." },
  dailyLimit: { exposure: 'plain', meaning: "A price vendor's free requests a day, or null where it states none." },
  detail: { exposure: 'plain', meaning: 'What else Kuna knows in its own words, such as why the last fetch got nothing, which Google permissions are granted, or the model in use. Empty for none.' },
}

/** What a service row says of the last Test of its kept key, both null with none. */
export function keyTestFields(test: LastKeyTest | null): Pick<OutsideService, 'keyTest' | 'keyTestedAt'> {
  return { keyTest: test?.outcome ?? null, keyTestedAt: test?.testedAt ?? null }
}

/** The kind that lists the services, over the rows a reader builds from what its app holds. */
export function outsideServicesKind(rows: () => readonly OutsideService[]): ReadableKind {
  return readableKind({ kind: OUTSIDE_SERVICES, about: words.outsideServices, fields: OUTSIDE_SERVICE_FIELDS, dated: null, rows, currencyOf: () => EURO })
}
