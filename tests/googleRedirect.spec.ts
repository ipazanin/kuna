// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../src/shared/google/loadScript', () => ({ loadScript: async () => {} }))

import { invoiceDrafts } from '../src/apps/company/invoicing/application/invoiceGoogle'
import { askSilentlyOnOpen, currentToken, forgetGoogleSignIn, googleAccess, needScopes, requestAccess, signsInByRedirect, takeGoogleRedirect, tokenFor } from '../src/shared/google/googleAuth'
import { REDIRECT_SIGN_IN_QUERY, authorizationUrl, redirectFragmentOf, resumedBy, savePendingRedirect, settleRedirect, takePendingRedirect } from '../src/shared/google/googleRedirect'
import type { PendingRedirect } from '../src/shared/google/googleRedirect'
import { scopeRequest } from '../src/shared/google/googleScopes'
import { loadGrantedScopes, loadNeededScopes, loadSilentRefusal, loadSilentRefusalDescription } from '../src/shared/google/googleSession'

const DRIVE_FILE = 'https://www.googleapis.com/auth/drive.file'
const DRIVE_APPDATA = 'https://www.googleapis.com/auth/drive.appdata'
const GMAIL_COMPOSE = 'https://www.googleapis.com/auth/gmail.compose'
/** The `scope` Google sends back for a grant of every scope the app asks for. */
const EVERY_SCOPE = `${DRIVE_FILE} ${DRIVE_APPDATA} ${GMAIL_COMPOSE} openid https://www.googleapis.com/auth/userinfo.email`
const PENDING: PendingRedirect = { state: 'one-time-state', scopes: ['drive.file', 'drive.appdata', 'gmail.compose'], resume: 'sync', route: '#/company/settings?tab=category-rules', ask: 'tap' }
const BACK_AT = Date.parse('2026-10-21T09:00:00.000Z')

beforeEach(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => {
      throw new Error('A test reached for the network')
    }),
  )
  localStorage.setItem('kuna.google-account', 'owner@example.com')
})

afterEach(() => {
  forgetGoogleSignIn()
  localStorage.clear()
  sessionStorage.clear()
  window.history.replaceState(null, '', '/kuna/')
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
  vi.useRealTimers()
})

/** Loads the app as Google sends the tab back to it with this fragment. */
function comeBackWith(fragment: string): void {
  window.history.replaceState(null, '', `/kuna/#${fragment}`)
}

function tokenFragment(scope: string, state = 'one-time-state', token = 'ya29.one'): string {
  return `access_token=${token}&token_type=Bearer&expires_in=3599&scope=${encodeURIComponent(scope)}&state=${state}`
}

function configureGoogle(): void {
  vi.stubEnv('VITE_GOOGLE_CLIENT_ID', 'client.apps.googleusercontent.com')
  vi.stubEnv('VITE_GOOGLE_API_KEY', 'key')
  vi.stubEnv('VITE_GOOGLE_PROJECT_NUMBER', '1')
}

/** Makes the device sign in by redirect, as a phone or the installed app does, or in the popup, as a desktop does. */
function onPhone(phone: boolean): void {
  vi.stubGlobal('matchMedia', () => ({ matches: phone }))
}

/** The ask the tab left with, left in place for the return to take. */
function askLeftWith(): PendingRedirect | null {
  const ask = takePendingRedirect()
  if (ask !== null) {
    savePendingRedirect(ask)
  }
  return ask
}

describe('the address the tab goes to', () => {
  it('asks for exactly the scopes given with the sign-in scopes, never the ones granted before, with the state and the login hint', () => {
    const url = new URL(
      authorizationUrl({
        clientId: 'client.apps.googleusercontent.com',
        redirectUri: 'https://ipazanin.github.io/kuna/',
        scopes: ['gmail.compose', 'drive.file', 'drive.appdata'],
        state: 'one-time-state',
        loginHint: 'owner@example.com',
        silent: false,
      }),
    )

    expect(`${url.origin}${url.pathname}`).toBe('https://accounts.google.com/o/oauth2/v2/auth')
    expect(Object.fromEntries(url.searchParams)).toEqual({
      client_id: 'client.apps.googleusercontent.com',
      redirect_uri: 'https://ipazanin.github.io/kuna/',
      response_type: 'token',
      scope: `openid email ${DRIVE_FILE} ${DRIVE_APPDATA} ${GMAIL_COMPOSE}`,
      state: 'one-time-state',
      include_granted_scopes: 'false',
      login_hint: 'owner@example.com',
    })
  })

  it('shows no screen at Google when the ask is silent, and leaves the login hint out when no account is remembered', () => {
    const url = new URL(authorizationUrl({ clientId: 'client', redirectUri: 'https://ipazanin.github.io/kuna/', scopes: ['drive.file'], state: 's', loginHint: null, silent: true }))

    expect(url.searchParams.get('scope')).toBe(scopeRequest(['drive.file']))
    expect(url.searchParams.get('prompt')).toBe('none')
    expect(url.searchParams.has('login_hint')).toBe(false)
  })
})

describe('which devices sign in by redirect', () => {
  it('asks the browser about a coarse pointer or the installed app', () => {
    const asked: string[] = []
    vi.stubGlobal('matchMedia', (query: string) => {
      asked.push(query)
      return { matches: true }
    })

    expect(signsInByRedirect()).toBe(true)
    expect(asked).toEqual([REDIRECT_SIGN_IN_QUERY])
    expect(REDIRECT_SIGN_IN_QUERY).toBe('(pointer: coarse), (display-mode: standalone)')
  })

  it('keeps the popup on a desktop with a mouse in a browser tab', () => {
    onPhone(false)

    expect(signsInByRedirect()).toBe(false)
  })
})

describe('reading the fragment', () => {
  it('reads a token, its lifetime, its scopes and the state', () => {
    expect(redirectFragmentOf(`#${tokenFragment(EVERY_SCOPE)}`)).toEqual({ kind: 'token', accessToken: 'ya29.one', expiresIn: 3599, scope: EVERY_SCOPE, state: 'one-time-state' })
  })

  it('reads an error with its description', () => {
    expect(redirectFragmentOf('#error=access_denied&state=one-time-state')).toEqual({ kind: 'error', error: 'access_denied', description: null, state: 'one-time-state' })
    expect(redirectFragmentOf('#error=invalid_request&error_description=Missing+scope')).toEqual({ kind: 'error', error: 'invalid_request', description: 'Missing scope', state: null })
    expect(redirectFragmentOf('#error=access_denied&error_description=&state=one-time-state')).toEqual({ kind: 'error', error: 'access_denied', description: null, state: 'one-time-state' })
  })

  it('leaves an ordinary hash route, an empty hash and an unrelated anchor alone', () => {
    expect(redirectFragmentOf('#/company/settings?tab=category-rules')).toBeNull()
    expect(redirectFragmentOf('')).toBeNull()
    expect(redirectFragmentOf('#billing-month-2026-10')).toBeNull()
  })
})

describe('checking the answer against the request', () => {
  const token = { kind: 'token', accessToken: 'ya29.one', expiresIn: 3599, scope: EVERY_SCOPE, state: 'one-time-state' } as const

  it('keeps one token for every scope asked, counting its lifetime from the return, and goes back to the route left', () => {
    expect(settleRedirect(token, PENDING, BACK_AT)).toEqual({
      kind: 'granted',
      token: { value: 'ya29.one', scopes: ['drive.file', 'drive.appdata', 'gmail.compose'], expiresAt: BACK_AT + 3_599_000 },
      asked: PENDING.scopes,
      resume: 'sync',
      route: '#/company/settings?tab=category-rules',
      ask: 'tap',
    })
  })

  it('keeps a token with the hidden folder unticked on the consent screen, with the scopes it does carry', () => {
    const partial = settleRedirect({ ...token, scope: `${DRIVE_FILE} ${GMAIL_COMPOSE} openid` }, PENDING, BACK_AT)

    expect(partial).toMatchObject({ kind: 'granted', token: { scopes: ['drive.file', 'gmail.compose'] }, asked: PENDING.scopes })
  })

  it('refuses a token with another state, with no state, or that this tab never asked for, and goes to the start when it never asked', () => {
    for (const [fragment, pending] of [
      [{ ...token, state: 'forged' }, PENDING],
      [{ ...token, state: null }, PENDING],
      [token, null],
    ] as const) {
      const answer = settleRedirect(fragment, pending, BACK_AT)
      expect(answer).toMatchObject({ kind: 'refused', error: 'forged', resume: 'none' })
      expect(answer).not.toHaveProperty('token')
    }
    expect(settleRedirect({ ...token, state: 'forged' }, PENDING, BACK_AT).route).toBe('#/company/settings?tab=category-rules')
    expect(settleRedirect(token, null, BACK_AT).route).toBe('#/')
  })

  it("carries Google's error, and what the ask resumes, whatever Google answers", () => {
    const denied = settleRedirect({ kind: 'error', error: 'access_denied', description: null, state: 'one-time-state' }, PENDING, BACK_AT)
    const silent = settleRedirect({ kind: 'error', error: 'interaction_required', description: null, state: 'one-time-state' }, { ...PENDING, resume: 'none', ask: 'silent' }, BACK_AT)

    expect(denied).toEqual({ kind: 'refused', error: 'access_denied', description: null, resume: 'sync', route: '#/company/settings?tab=category-rules', ask: 'tap' })
    expect(silent).toMatchObject({ kind: 'refused', error: 'interaction_required', ask: 'silent' })
  })

  it('refuses a token with no usable lifetime', () => {
    expect(settleRedirect({ ...token, expiresIn: Number.NaN }, PENDING, BACK_AT)).toMatchObject({ kind: 'refused', error: 'no-token' })
  })
})

describe('the pending redirect', () => {
  it('is good once', () => {
    savePendingRedirect(PENDING)

    expect(takePendingRedirect()).toEqual(PENDING)
    expect(takePendingRedirect()).toBeNull()
  })

  it('keeps only the scopes the app knows, and refuses an unknown resume, an unknown ask or one without scopes', () => {
    localStorage.setItem('kuna.google-redirect', JSON.stringify({ ...PENDING, scopes: ['drive.file', 'calendar'] }))
    expect(takePendingRedirect()).toEqual({ ...PENDING, scopes: ['drive.file'] })

    for (const broken of [
      { ...PENDING, resume: 'open' },
      { ...PENDING, ask: 'silent-on-open' },
      { ...PENDING, scopes: 'drive.file' },
    ]) {
      localStorage.setItem('kuna.google-redirect', JSON.stringify(broken))
      expect(takePendingRedirect()).toBeNull()
    }
  })

  it('keeps the app a find or a pick names, refuses one that names none, and carries no app for a sync', () => {
    const find: PendingRedirect = { ...PENDING, resume: 'find', app: 'loans' }
    savePendingRedirect(find)
    expect(takePendingRedirect()).toEqual(find)

    for (const broken of [
      { ...PENDING, resume: 'find' },
      { ...PENDING, resume: 'pick', app: '' },
      { ...PENDING, resume: 'pick', app: 7 },
    ]) {
      localStorage.setItem('kuna.google-redirect', JSON.stringify(broken))
      expect(takePendingRedirect()).toBeNull()
    }

    localStorage.setItem('kuna.google-redirect', JSON.stringify({ ...PENDING, app: 'loans' }))
    expect(takePendingRedirect()).toEqual(PENDING)
  })
})

describe('the app a return resumes', () => {
  const token = { kind: 'token', accessToken: 'ya29.one', expiresIn: 3599, scope: EVERY_SCOPE, state: 'one-time-state' } as const

  it('hands a find or a pick to the app that asked for it alone', () => {
    const pick = settleRedirect(token, { ...PENDING, resume: 'pick', app: 'loans' }, BACK_AT)

    expect(pick).toMatchObject({ kind: 'granted', resume: 'pick', app: 'loans' })
    expect(resumedBy(pick, 'loans')).toBe(pick)
    expect(resumedBy(pick, 'company')).toBeNull()
  })

  it('hands a sync, a return that resumes nothing and no return at all to no app', () => {
    expect(resumedBy(settleRedirect(token, PENDING, BACK_AT), 'company')).toBeNull()
    expect(resumedBy(settleRedirect(token, { ...PENDING, resume: 'none' }, BACK_AT), 'company')).toBeNull()
    expect(resumedBy(null, 'company')).toBeNull()
  })
})

describe('coming back to the app', () => {
  it('holds one token for several scopes in page memory only, takes it out of the address and puts the route back', () => {
    savePendingRedirect(PENDING)
    window.history.replaceState(null, '', `/kuna/?theme=dark#${tokenFragment(EVERY_SCOPE)}`)

    expect(takeGoogleRedirect()).toMatchObject({ kind: 'granted', resume: 'sync', route: '#/company/settings?tab=category-rules' })
    expect(`${window.location.pathname}${window.location.search}${window.location.hash}`).toBe('/kuna/?theme=dark#/company/settings?tab=category-rules')
    expect([currentToken('drive.file'), currentToken('drive.appdata'), currentToken('gmail.compose')]).toEqual(['ya29.one', 'ya29.one', 'ya29.one'])
    expect(googleAccess()).toEqual({ scopes: ['drive.file', 'drive.appdata', 'gmail.compose'], refusal: null, description: null })
    expect(loadGrantedScopes()).toEqual(['drive.file', 'drive.appdata', 'gmail.compose'])
    expect(JSON.stringify({ ...localStorage, ...sessionStorage })).not.toContain('ya29.one')
  })

  it('holds a partial grant with the hidden folder unticked, and notes the hidden folder as not granted while keeping a grant it did not ask about', () => {
    localStorage.setItem('kuna.google-granted', JSON.stringify(['drive.file', 'drive.appdata', 'gmail.compose']))
    savePendingRedirect({ ...PENDING, scopes: ['drive.file', 'drive.appdata'] })
    comeBackWith(tokenFragment(`${DRIVE_FILE} openid`))

    expect(takeGoogleRedirect()).toMatchObject({ kind: 'granted', token: { scopes: ['drive.file'] } })
    expect(currentToken('drive.file')).toBe('ya29.one')
    expect(currentToken('drive.appdata')).toBeNull()
    expect(googleAccess().scopes).toEqual(['drive.file'])
    expect(loadGrantedScopes()).toEqual(['drive.file', 'gmail.compose'])
  })

  it('notes only what Google granted on the first grant, with no books file the books in the browser never asked for', () => {
    savePendingRedirect({ ...PENDING, scopes: ['gmail.readonly'] })
    comeBackWith(tokenFragment('https://www.googleapis.com/auth/gmail.readonly openid'))

    expect(takeGoogleRedirect()).toMatchObject({ kind: 'granted', token: { scopes: ['gmail.readonly'] } })
    expect(loadGrantedScopes()).toEqual(['gmail.readonly'])
  })

  it('lets the token run out a minute early', () => {
    vi.useFakeTimers({ now: BACK_AT })
    savePendingRedirect(PENDING)
    comeBackWith(tokenFragment(EVERY_SCOPE))
    takeGoogleRedirect()

    vi.setSystemTime(BACK_AT + 3_599_000 - 60_000)

    expect(currentToken('drive.file')).toBeNull()
  })

  it('keeps nothing from a forged answer, still clears the address, and says why for the sync control', () => {
    savePendingRedirect(PENDING)
    comeBackWith(tokenFragment(EVERY_SCOPE, 'forged', 'ya29.forged'))

    expect(takeGoogleRedirect()).toMatchObject({ kind: 'refused' })
    expect(window.location.hash).toBe('#/company/settings?tab=category-rules')
    expect(currentToken('drive.file')).toBeNull()
    expect(googleAccess()).toEqual({ scopes: null, refusal: 'forged', description: null })
  })

  it('does nothing on an ordinary load', () => {
    window.history.replaceState(null, '', '/kuna/#/company/transactions')

    expect(takeGoogleRedirect()).toBeNull()
    expect(window.location.hash).toBe('#/company/transactions')
  })

  it('reads the account email once for the login hint when the device has none', async () => {
    localStorage.removeItem('kuna.google-account')
    const userinfo = vi.fn(async () => new Response(JSON.stringify({ email: 'owner@example.com' })))
    vi.stubGlobal('fetch', userinfo)
    savePendingRedirect(PENDING)
    comeBackWith(tokenFragment(EVERY_SCOPE))

    takeGoogleRedirect()
    await vi.waitFor(() => expect(localStorage.getItem('kuna.google-account')).toBe('owner@example.com'))

    expect(userinfo).toHaveBeenCalledOnce()
  })
})

describe('the silent trip as the app opens', () => {
  it('asks only for the scopes Google granted that the books still need, and before any grant for the books file', () => {
    configureGoogle()
    needScopes(['drive.file', 'drive.appdata'])
    expect(askSilentlyOnOpen(true)).toBe(true)
    expect(askLeftWith()).toMatchObject({ scopes: ['drive.file'], resume: 'none', ask: 'silent' })
    takePendingRedirect()
    localStorage.clear()

    localStorage.setItem('kuna.google-granted', JSON.stringify(['drive.file', 'drive.appdata', 'gmail.compose']))
    needScopes(['drive.file', 'drive.appdata'])
    expect(askSilentlyOnOpen(true)).toBe(true)
    expect(askLeftWith()).toMatchObject({ scopes: ['drive.file', 'drive.appdata'], ask: 'silent' })
  })

  it('always carries the books file, even when the needs were last worked out for books kept in this browser', () => {
    configureGoogle()
    localStorage.setItem('kuna.google-granted', JSON.stringify(['drive.file', 'drive.appdata']))
    needScopes([])
    expect(askSilentlyOnOpen(true)).toBe(true)
    expect(askLeftWith()).toMatchObject({ scopes: ['drive.file'], ask: 'silent' })
  })

  it('asks for the granted Gmail scopes alone while no books are on Drive, so books kept in this browser that read the mail sync on open', () => {
    configureGoogle()
    localStorage.setItem('kuna.google-granted', JSON.stringify(['drive.file', 'gmail.readonly', 'gmail.compose']))
    needScopes(['gmail.readonly'])

    expect(askSilentlyOnOpen(false)).toBe(true)
    expect(askLeftWith()).toMatchObject({ scopes: ['gmail.readonly'], resume: 'none', ask: 'silent' })
  })

  it('stays while no books are on Drive and Google granted nothing the books need', () => {
    for (const [granted, needs] of [
      [null, ['gmail.readonly']],
      [['gmail.compose'], ['gmail.readonly']],
      [['gmail.readonly'], []],
    ] as const) {
      localStorage.clear()
      configureGoogle()
      if (granted !== null) {
        localStorage.setItem('kuna.google-granted', JSON.stringify(granted))
      }
      needScopes(needs)

      expect(askSilentlyOnOpen(false)).toBe(false)
      expect(takePendingRedirect()).toBeNull()
      expect(loadSilentRefusal()).toBeNull()
    }
  })

  it('stays on a device whose silent trip Google refused, also for books kept in this browser that read the mail', () => {
    configureGoogle()
    localStorage.setItem('kuna.google-granted', JSON.stringify(['gmail.readonly']))
    localStorage.setItem('kuna.google-silent-refused', 'interaction_required')
    needScopes(['gmail.readonly'])

    expect(askSilentlyOnOpen(false)).toBe(false)
    expect(takePendingRedirect()).toBeNull()
  })

  it('stays when Google never granted the books file, since that token could not sync', () => {
    configureGoogle()
    localStorage.setItem('kuna.google-granted', JSON.stringify(['drive.appdata']))
    needScopes(['drive.file', 'drive.appdata'])

    expect(askSilentlyOnOpen(true)).toBe(false)
    expect(takePendingRedirect()).toBeNull()
    expect(loadSilentRefusal()).toBeNull()
  })

  it('comes back with one token for every scope asked', () => {
    configureGoogle()
    localStorage.setItem('kuna.google-granted', JSON.stringify(['drive.file', 'drive.appdata']))
    needScopes(['drive.file', 'drive.appdata', 'gmail.compose'])
    expect(askSilentlyOnOpen(true)).toBe(true)
    comeBackWith(tokenFragment(`${DRIVE_FILE} ${DRIVE_APPDATA} openid`, askLeftWith()!.state))

    expect(takeGoogleRedirect()).toMatchObject({ kind: 'granted', ask: 'silent' })
    expect([currentToken('drive.file'), currentToken('drive.appdata')]).toEqual(['ya29.one', 'ya29.one'])
    expect(loadSilentRefusal()).toBeNull()
  })

  it('stops going round on a device whose silent trip Google refused, which the sync control then shows', () => {
    for (const error of ['interaction_required', 'login_required', 'consent_required']) {
      localStorage.clear()
      configureGoogle()
      expect(askSilentlyOnOpen(true)).toBe(true)
      comeBackWith(`error=${error}&state=${askLeftWith()!.state}`)

      expect(takeGoogleRedirect()).toMatchObject({ kind: 'refused', error, ask: 'silent' })
      expect(loadSilentRefusal()).toBe(error)
      expect(googleAccess()).toEqual({ scopes: null, refusal: error, description: null })
      expect(askSilentlyOnOpen(true)).toBe(false)
      expect(takePendingRedirect()).toBeNull()
    }
  })

  it("keeps Google's error description with a refused silent trip and forgets it once a token comes", () => {
    configureGoogle()
    expect(askSilentlyOnOpen(true)).toBe(true)
    comeBackWith(`error=access_denied&error_description=Blocked+by+policy&state=${askLeftWith()!.state}`)

    expect(takeGoogleRedirect()).toMatchObject({ kind: 'refused', error: 'access_denied', description: 'Blocked by policy' })
    expect(loadSilentRefusalDescription()).toBe('Blocked by policy')
    expect(googleAccess()).toEqual({ scopes: null, refusal: 'access_denied', description: 'Blocked by policy' })

    savePendingRedirect({ ...PENDING, resume: 'none', ask: 'silent' })
    comeBackWith(tokenFragment(EVERY_SCOPE))
    takeGoogleRedirect()

    expect([loadSilentRefusal(), loadSilentRefusalDescription()]).toEqual([null, null])
    expect(googleAccess().description).toBeNull()
  })

  it("forgets Google's description once a tap brings a token, also where the refusal stays to keep the silent trip off", () => {
    localStorage.setItem('kuna.google-silent-refused', 'interaction_required')
    localStorage.setItem('kuna.google-silent-refused-description', 'Blocked by policy')
    savePendingRedirect(PENDING)
    comeBackWith(tokenFragment(EVERY_SCOPE))
    takeGoogleRedirect()

    expect([loadSilentRefusal(), loadSilentRefusalDescription()]).toEqual(['interaction_required', null])
    expect(googleAccess().description).toBeNull()
  })

  it("stops going round when the tab came back without Google's answer", () => {
    configureGoogle()
    expect(askSilentlyOnOpen(true)).toBe(true)
    takePendingRedirect()

    expect(askSilentlyOnOpen(true)).toBe(false)
    expect(takePendingRedirect()).toBeNull()
  })

  it('goes round again once a tap brings a token after a sign-in or a consent Google asked for, but not after it said the browser needs a person', () => {
    for (const [error, cleared] of [
      ['login_required', true],
      ['unanswered', true],
      ['interaction_required', false],
    ] as const) {
      localStorage.setItem('kuna.google-silent-refused', error)
      savePendingRedirect(PENDING)
      comeBackWith(tokenFragment(EVERY_SCOPE))
      takeGoogleRedirect()

      expect(loadSilentRefusal()).toBe(cleared ? null : error)
    }
  })

  it('stays when the browser keeps no site storage, or the Google variables are missing, and leaves no mark', () => {
    configureGoogle()
    vi.spyOn(Storage.prototype, 'setItem').mockImplementationOnce(() => {
      throw new Error('denied')
    })
    expect(askSilentlyOnOpen(true)).toBe(false)

    vi.stubEnv('VITE_GOOGLE_CLIENT_ID', '')
    expect(askSilentlyOnOpen(true)).toBe(false)
    expect(loadSilentRefusal()).toBeNull()
    expect(takePendingRedirect()).toBeNull()
  })
})

describe('asking in a tap', () => {
  it('on a phone, leaves for Google with the books file, every scope the settings need and the one missing, to resume the sync', async () => {
    configureGoogle()
    onPhone(true)
    needScopes(['drive.file', 'gmail.compose'])

    void requestAccess(['drive.appdata'], { resume: 'sync' })
    await Promise.resolve()
    const left = askLeftWith()!

    expect(left).toMatchObject({ scopes: ['drive.file', 'drive.appdata', 'gmail.compose'], resume: 'sync', ask: 'tap' })
    comeBackWith(tokenFragment(EVERY_SCOPE, left.state))
    expect(takeGoogleRedirect()).toMatchObject({ kind: 'granted', resume: 'sync', ask: 'tap' })
    expect(currentToken('drive.appdata')).toBe('ya29.one')
  })

  it('asks for Gmail read alone while the only books the sync runs are kept in this browser, and no Drive scope', async () => {
    configureGoogle()
    onPhone(true)
    needScopes(['gmail.readonly'])

    void requestAccess(['gmail.readonly'], { resume: 'sync' })
    await Promise.resolve()

    expect(askLeftWith()).toMatchObject({ scopes: ['gmail.readonly'], resume: 'sync', ask: 'tap' })
  })

  it('on a phone, refuses an action that could not run again instead of leaving the page', async () => {
    configureGoogle()
    onPhone(true)

    await expect(tokenFor('gmail.compose', null)).rejects.toThrow('asking for it on a phone would leave the page')
    expect(takePendingRedirect()).toBeNull()
  })

  it('on a phone, leaves the page for Gmail when the invoice dialog needs drafts, and resumes nothing', async () => {
    configureGoogle()
    onPhone(true)
    needScopes(['drive.file'])

    void invoiceDrafts()
    await Promise.resolve()
    const left = askLeftWith()!

    expect(left).toMatchObject({ scopes: ['drive.file', 'gmail.compose'], resume: 'none', ask: 'tap' })
  })

  it("on a desktop, holds the popup's one token, and says when it lacks the scope the action needs", async () => {
    configureGoogle()
    onPhone(false)
    const asked: string[] = []
    let granted = EVERY_SCOPE
    vi.stubGlobal('google', {
      accounts: {
        oauth2: {
          initTokenClient: (config: google.accounts.oauth2.TokenClientConfig) => ({
            requestAccessToken: () => {
              asked.push(config.scope)
              config.callback({ access_token: 'ya29.popup', expires_in: '3599', scope: granted } as google.accounts.oauth2.TokenResponse)
            },
          }),
        },
      },
    })
    needScopes(['drive.file', 'drive.appdata'])

    expect(await tokenFor('gmail.compose', null)).toBe('ya29.popup')
    expect(asked).toEqual([scopeRequest(['drive.file', 'drive.appdata', 'gmail.compose'])])
    expect(currentToken('drive.appdata')).toBe('ya29.popup')

    forgetGoogleSignIn()
    granted = `${DRIVE_FILE} openid`
    await expect(tokenFor('gmail.compose', null)).rejects.toThrow('Gmail access was not allowed')
    expect(currentToken('drive.file')).toBe('ya29.popup')
  })

  it('forgets the token, the grants and the device mark on sign-out, and keeps what the books need', () => {
    needScopes(['drive.file'])
    savePendingRedirect(PENDING)
    comeBackWith(tokenFragment(EVERY_SCOPE))
    takeGoogleRedirect()
    localStorage.setItem('kuna.google-silent-refused', 'interaction_required')

    forgetGoogleSignIn()

    expect(currentToken('drive.file')).toBeNull()
    expect(loadGrantedScopes()).toBeNull()
    expect(loadSilentRefusal()).toBeNull()
    expect(googleAccess()).toEqual({ scopes: null, refusal: null, description: null })
    expect(loadNeededScopes()).toEqual(['drive.file'])
  })
})
