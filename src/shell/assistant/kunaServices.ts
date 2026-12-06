import { keyTestFields } from '../../shared/app/outsideServices'
import type { OutsideService, ServiceState } from '../../shared/app/outsideServices'
import type { ProviderPreset } from '../../shared/ai/domain/providerPresets'
import type { GoogleScope } from '../../shared/google/googleScopes'
import type { LastKeyTest } from '../../shared/secrets/domain/lastKeyTest'

/** What this browser keeps about Google, none of it a secret. */
export interface GoogleStanding {
  readonly signedIn: boolean
  readonly granted: readonly GoogleScope[]
  readonly needed: readonly GoogleScope[]
  readonly silentRefusal: boolean
}

/** What this device holds for the AI company in use. */
export interface AiCompanyStanding {
  readonly preset: ProviderPreset | null
  readonly keyKept: boolean
  readonly keyTest: LastKeyTest | null
  readonly model: string
  readonly webSearch: boolean
}

function scopesText(scopes: readonly GoogleScope[]): string {
  return scopes.length === 0 ? 'none' : scopes.join(', ')
}

export function googleService(google: GoogleStanding): OutsideService {
  const missing = google.needed.filter((scope) => !google.granted.includes(scope))
  const state: ServiceState = !google.signedIn ? 'signed-out' : google.silentRefusal ? 'last-run-failed' : 'ready'
  return {
    id: 'google',
    name: 'Google',
    kind: 'google',
    state,
    keyKept: null,
    keyTest: null,
    keyTestedAt: null,
    lastAnswered: null,
    endsOn: null,
    requestsToday: null,
    dailyLimit: null,
    detail: `permissions granted: ${scopesText(google.granted)}. needed and not granted: ${scopesText(missing)}${google.silentRefusal ? '. the last silent sign-in was refused' : ''}`,
  }
}

export function aiCompanyService({ preset, keyKept, keyTest, model, webSearch }: AiCompanyStanding): OutsideService {
  return {
    id: 'ai-company',
    name: preset?.name ?? 'AI company',
    kind: 'ai-company',
    state: preset === null ? 'not-set-up' : !keyKept ? 'no-key' : keyTest?.outcome === 'refused' ? 'last-run-failed' : 'ready',
    keyKept: preset === null ? null : keyKept,
    ...keyTestFields(keyTest),
    lastAnswered: null,
    endsOn: null,
    requestsToday: null,
    dailyLimit: null,
    detail: preset === null ? '' : `model ${model}, web search ${webSearch ? 'on' : 'off'}`,
  }
}
