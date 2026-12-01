// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest'

import { forgetGoogleSignInUnlessNeeded, whenGoogleIsNeeded } from '../src/shared/google/googleAuth'
import { loadGrantedScopes, saveGrantedScopes } from '../src/shared/google/googleSession'

beforeEach(() => {
  localStorage.clear()
  saveGrantedScopes(['gmail.readonly'])
})

describe('forgetting the Google sign-in unless the page needs it', () => {
  it('keeps it while nothing has said whether the page needs Google', () => {
    forgetGoogleSignInUnlessNeeded()

    expect(loadGrantedScopes()).toEqual(['gmail.readonly'])
  })

  it('forgets it once the page says it needs no Google', () => {
    whenGoogleIsNeeded(() => false)

    forgetGoogleSignInUnlessNeeded()

    expect(loadGrantedScopes()).toBeNull()
  })
})
