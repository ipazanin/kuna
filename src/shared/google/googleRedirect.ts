import { GOOGLE_SCOPES, scopeRequest, scopesIn } from './googleScopes'
import type { GoogleScope } from './googleScopes'
import { words } from './words'
import { deviceText } from '../device/deviceChoice'

/**
 * Google's OAuth 2.0 implicit flow for client-side web apps, as a full-page redirect: for phones and
 * the installed app, where Google's popup can open unreadable, and for the silent trip as the app
 * opens. Google answers in the fragment of the app's own address.
 * https://developers.google.com/identity/protocols/oauth2/javascript-implicit-flow
 */
export const AUTHORIZATION_ENDPOINT = 'https://accounts.google.com/o/oauth2/v2/auth'

/** A touch screen as the main pointer, or the app installed from the browser, signs in by redirect. */
export const REDIRECT_SIGN_IN_QUERY = '(pointer: coarse), (display-mode: standalone)'

/**
 * What the page does once back from a tap's trip: sync, find an app's books by its mark or else in
 * the Picker, open that app's Picker, or nothing, for a step such as onboarding's access step that
 * the route brings back. A find or a pick names its app, so only that app resumes it. The silent
 * trip resumes nothing, since auto-sync carries on.
 */
export type RedirectResume = { readonly resume: 'sync' | 'none' } | { readonly resume: 'find' | 'pick'; readonly app: string }

/** How the tab went to Google: from a tap, with Google's consent screen when it needs one, or with `prompt=none` as the app opened. */
export type RedirectAsk = 'tap' | 'silent'

/** What a tab remembers while it is away at Google. `route` is the hash route to return to. */
export type PendingRedirect = RedirectResume & {
  readonly state: string
  /** The scopes asked for, which Google's answer is checked against. */
  readonly scopes: readonly GoogleScope[]
  readonly route: string
  readonly ask: RedirectAsk
}

export interface AuthorizationRequest {
  readonly clientId: string
  readonly redirectUri: string
  readonly scopes: readonly GoogleScope[]
  readonly state: string
  readonly loginHint: string | null
  /** True sends `prompt=none`: Google shows no screen and answers with an error when it would need one. */
  readonly silent: boolean
}

/**
 * The address the tab moves to. It asks for exactly these scopes, never for one granted before and
 * not asked for now. Without `silent` there is no `prompt`, so Google asks for consent only for a
 * scope not granted yet, and the person can untick any, so the scopes granted have to be read back.
 */
export function authorizationUrl(request: AuthorizationRequest): string {
  const query = new URLSearchParams({
    client_id: request.clientId,
    redirect_uri: request.redirectUri,
    response_type: 'token',
    scope: scopeRequest(request.scopes),
    state: request.state,
    include_granted_scopes: 'false',
  })
  if (request.loginHint !== null) {
    query.set('login_hint', request.loginHint)
  }
  if (request.silent) {
    query.set('prompt', 'none')
  }
  return `${AUTHORIZATION_ENDPOINT}?${query.toString()}`
}

/** Google's answer in the fragment of the address the tab came back to. */
export type RedirectFragment =
  | { readonly kind: 'token'; readonly accessToken: string; readonly expiresIn: number; readonly scope: string; readonly state: string | null }
  | { readonly kind: 'error'; readonly error: string; readonly description: string | null; readonly state: string | null }

/** Google's answer in a location hash, or null for an ordinary hash route such as `#/company/transactions`. */
export function redirectFragmentOf(hash: string): RedirectFragment | null {
  if (hash.startsWith('#/')) {
    return null
  }
  const fields = new URLSearchParams(hash.replace(/^#/, ''))
  const state = fields.get('state')
  const error = fields.get('error')
  if (error !== null) {
    const description = fields.get('error_description')
    return { kind: 'error', error, description: description === '' ? null : description, state }
  }
  const accessToken = fields.get('access_token')
  if (accessToken === null) {
    return null
  }
  return { kind: 'token', accessToken, expiresIn: Number(fields.get('expires_in')), scope: fields.get('scope') ?? '', state }
}

/** The one token of a page, held in memory only, with the app's scopes Google granted for it. */
export interface GoogleToken {
  readonly value: string
  readonly scopes: readonly GoogleScope[]
  /** Epoch milliseconds. */
  readonly expiresAt: number
}

/**
 * What coming back from Google amounts to. A token may carry fewer scopes than were asked for, when
 * the person unticked some. A refusal keeps no token, and `error` is Google's, such as
 * `interaction_required`, or `forged` for an answer this tab never asked for.
 */
export type RedirectReturn = RedirectResume &
  (
    | { readonly kind: 'granted'; readonly token: GoogleToken; readonly asked: readonly GoogleScope[]; readonly route: string; readonly ask: RedirectAsk }
    | { readonly kind: 'refused'; readonly error: string; readonly description: string | null; readonly route: string; readonly ask: RedirectAsk }
  )

/** What the pending redirect resumes, without the rest it remembered. */
function resumeOf(pending: PendingRedirect): RedirectResume {
  return pending.resume === 'find' || pending.resume === 'pick' ? { resume: pending.resume, app: pending.app } : { resume: pending.resume }
}

/** The answer when it resumes the app's find or pick, which only that app acts on, or else null. */
export function resumedBy(answer: RedirectReturn | null, app: string): RedirectReturn | null {
  return answer !== null && (answer.resume === 'find' || answer.resume === 'pick') && answer.app === app ? answer : null
}

/**
 * Checks Google's answer against what this tab asked for: the same one-time `state` and a token
 * that lasts. `now` is when the tab came back, from which `expires_in` counts.
 */
export function settleRedirect(fragment: RedirectFragment, pending: PendingRedirect | null, now: number): RedirectReturn {
  const route = pending !== null && pending.route.startsWith('#/') ? pending.route : '#/'
  if (pending === null || fragment.state === null || fragment.state !== pending.state) {
    return { kind: 'refused', error: 'forged', description: null, resume: 'none', route, ask: 'tap' }
  }
  const { scopes, ask } = pending
  const resume = resumeOf(pending)
  if (fragment.kind === 'error') {
    return { kind: 'refused', error: fragment.error, description: fragment.description, ...resume, route, ask }
  }
  if (!Number.isFinite(fragment.expiresIn) || fragment.expiresIn <= 0 || fragment.accessToken === '') {
    return { kind: 'refused', error: 'no-token', description: null, ...resume, route, ask }
  }
  const token = { value: fragment.accessToken, scopes: scopesIn(fragment.scope), expiresAt: now + fragment.expiresIn * 1000 }
  return { kind: 'granted', token, asked: scopes, ...resume, route, ask }
}

const keptPending = deviceText('kuna.google-redirect')

export function savePendingRedirect(pending: PendingRedirect): void {
  if (!keptPending.remember(JSON.stringify(pending))) throw new Error(words.noSiteStorage)
}

/**
 * The pending redirect, removed as it is read, so a `state` is good once. It is kept in localStorage
 * because an installed app may hand Google's page to a browser tab, which has its own session storage.
 */
export function takePendingRedirect(): PendingRedirect | null {
  const text = keptPending.read()
  keptPending.remember(null)
  return pendingOf(text)
}

function pendingOf(text: string | null): PendingRedirect | null {
  let candidate: unknown = null
  try {
    candidate = JSON.parse(text ?? 'null')
  } catch {
    return null
  }
  if (typeof candidate !== 'object' || candidate === null) {
    return null
  }
  const { state, scopes, resume, app, route, ask } = candidate as Record<string, unknown>
  if (typeof state !== 'string' || state === '' || typeof route !== 'string' || !Array.isArray(scopes)) return null
  if (ask !== 'tap' && ask !== 'silent') return null
  const asked = GOOGLE_SCOPES.filter((scope) => scopes.includes(scope))
  if (resume === 'find' || resume === 'pick') {
    return typeof app === 'string' && app !== '' ? { state, scopes: asked, resume, app, route, ask } : null
  }
  if (resume === 'sync' || resume === 'none') return { state, scopes: asked, resume, route, ask }
  return null
}
