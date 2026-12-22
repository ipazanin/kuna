// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { createRouter, createWebHashHistory } from 'vue-router'
import type { RouteLocationRaw } from 'vue-router'

import { bankLoanLink, editMovementLink, informalLoanLink, movementLink } from '../src/apps/loans/overview/presentation/loanLinks'
import { INFORMAL_LOAN_RECORDS } from '../src/apps/loans/workbook/domain/loanKinds'
import { recordIdOf } from '../src/shared/storage/domain/recordId'
import { linkedHashOnScreen, recordScreens } from '../scripts/support/recordScreens.mjs'
import { bankLoan, informalLoan, movement } from './fixtures/loans'

const router = createRouter({ history: createWebHashHistory('/kuna/'), routes: [{ path: '/:screen(.*)*', component: {} }] })

/** The href the app's RouterLink writes for the link. */
function href(to: RouteLocationRaw): string {
  return router.resolve(to).href
}

function hashOf(to: RouteLocationRaw): string {
  return href(to).slice(href(to).indexOf('#'))
}

const homeLoan = bankLoan()
const fromAna = informalLoan()
const fromIvo = informalLoan({ id: recordIdOf(INFORMAL_LOAN_RECORDS, '2d8b5e3a-7f4c-4a01-9c93-5e6f7a8b9c02'), name: 'From Ivo' })
const newest = movement(fromAna, '2026-05-10', 'repaid', 200)
const older = movement(fromAna, '2026-04-10', 'repaid', 100)

/** Fake Loans screens as the app draws their links: the overview's loan cards, the loan's movements newest first in a table, and a movement's Edit button. */
function fakeScreens(withInformalLoans: boolean): Map<string, string> {
  const loanCards = [
    `<a href="${href(bankLoanLink(homeLoan))}" data-testid="loan-card">Home loan</a>`,
    ...(withInformalLoans ? [fromAna, fromIvo].map((loan) => `<a href="${href(informalLoanLink(loan))}" data-testid="loan-card">${loan.name}</a>`) : []),
  ]
  const movementRows = [newest, older].map((line) => `<tbody><tr data-record-row data-testid="movement-line"><th><a href="${href(movementLink(line))}">Repaid</a></th></tr></tbody>`)
  return new Map([
    ['#/loans', `<a href="${href({ path: '/loans/bank-loan/new' })}">Add bank loan</a>${loanCards.join('')}`],
    [hashOf(informalLoanLink(fromAna)), `<a href="${href({ path: '/loans' })}">All loans</a><table>${movementRows.join('')}</table>`],
    [hashOf(movementLink(newest)), `<a href="${href(editMovementLink(newest))}" data-testid="movement-page-edit">Edit</a>`],
  ])
}

/** Opens a fake screen by its hash and reads the link off it, as the shots do in the browser. */
function hashOnFake(screens: Map<string, string>) {
  return async (hash: string, link: string): Promise<string | null> => {
    document.body.innerHTML = screens.get(hash) ?? ''
    return linkedHashOnScreen(link)
  }
}

const LOANS = [{ name: 'loans', hash: '#/loans' }]
const EVERY_RECORD = new Set(['loans-bank-loan', 'loans-informal-loan', 'loans-movement', 'loans-movement-edit'])

afterEach(() => {
  document.body.innerHTML = ''
})

describe('record screens of real-book shots', () => {
  it("reach the first bank loan, the first informal loan, its newest movement and that movement's edit page from Loans", async () => {
    const reached = await recordScreens(EVERY_RECORD, LOANS, hashOnFake(fakeScreens(true)))

    expect(reached.screens).toEqual([
      { name: 'loans-bank-loan', hash: hashOf(bankLoanLink(homeLoan)) },
      { name: 'loans-informal-loan', hash: hashOf(informalLoanLink(fromAna)) },
      { name: 'loans-movement', hash: hashOf(movementLink(newest)) },
      { name: 'loans-movement-edit', hash: hashOf(editMovementLink(newest)) },
    ])
    expect(reached.unreached).toEqual([])
  })

  it('follow the loan and its movement to reach the edit page alone, and shoot only that', async () => {
    const opened: string[] = []
    const fake = hashOnFake(fakeScreens(true))
    const reached = await recordScreens(new Set(['loans-movement-edit']), LOANS, (hash: string, link: string) => {
      opened.push(hash)
      return fake(hash, link)
    })

    expect(reached.screens).toEqual([{ name: 'loans-movement-edit', hash: hashOf(editMovementLink(newest)) }])
    expect(opened).toEqual(['#/loans', hashOf(informalLoanLink(fromAna)), hashOf(movementLink(newest))])
  })

  it('name the screens a book without an informal loan cannot reach and keep its bank loan', async () => {
    const reached = await recordScreens(EVERY_RECORD, LOANS, hashOnFake(fakeScreens(false)))

    expect(reached.screens).toEqual([{ name: 'loans-bank-loan', hash: hashOf(bankLoanLink(homeLoan)) }])
    expect(reached.unreached).toEqual([
      'loans-informal-loan is not shot, since loans shows no a[href*="#/loans/informal-loan?"].',
      'loans-movement is not shot, since loans-informal-loan could not be reached.',
      'loans-movement-edit is not shot, since loans-movement could not be reached.',
    ])
  })

  it('open nothing when no record screen is wanted', async () => {
    const opened: string[] = []
    const reached = await recordScreens(new Set(), LOANS, async (hash: string) => {
      opened.push(hash)
      return null
    })

    expect(reached).toEqual({ screens: [], unreached: [] })
    expect(opened).toEqual([])
  })
})
