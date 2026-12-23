// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { cardWidthsOnScreen } from '../scripts/support/cardWidths.mjs'

/** jsdom lays nothing out, so each element the check should see gets a box. An element left without one counts as hidden. */
function place(selector: string, box: { width: number; top?: number; height?: number }): void {
  const top = box.top ?? 0
  const height = box.height ?? 100
  const rect = { left: 0, top, width: box.width, height, right: box.width, bottom: top + height, x: 0, y: top, toJSON: () => ({}) }
  for (const element of document.querySelectorAll(selector)) {
    element.getBoundingClientRect = () => rect as DOMRect
    element.getClientRects = () => [rect] as unknown as DOMRectList
  }
}

function widenWindow(px: number): void {
  Object.defineProperty(window, 'innerWidth', { value: px, configurable: true })
}

const WORDS_CARD = '<section data-app-card class="card"><header><h2>Assistant</h2></header><p>Words and fields.</p></section>'
const LIST_CARD = '<section data-app-card class="card"><header><h2>Entries</h2></header><ul class="flex flex-col"><li data-list-row>Bakery</li></ul></section>'

beforeEach(() => {
  document.documentElement.style.fontSize = '16px'
  widenWindow(1440)
})

afterEach(() => {
  document.body.innerHTML = ''
})

describe("a tab's lone card of words and fields", () => {
  it('fails wider than 42rem straight in its panel', () => {
    document.body.innerHTML = `<div role="tabpanel">${WORDS_CARD}</div>`
    place('.card', { width: 800 })

    expect(cardWidthsOnScreen().wideLoneCards).toEqual(['"Assistant", the one card of its tab, is 800 px wide, past the 42rem measure'])
  })

  it('fails wider than 42rem inside one wrapper with no box of its own', () => {
    document.body.innerHTML = `<div role="tabpanel"><div class="wrapper">${WORDS_CARD}</div></div>`
    place('.wrapper, .card', { width: 800 })

    expect(cardWidthsOnScreen().wideLoneCards).toHaveLength(1)
  })

  it('passes inside a wrapper that draws a box of its own', () => {
    document.body.innerHTML = `<div role="tabpanel"><div class="wrapper" style="padding: 16px">${WORDS_CARD}</div></div>`
    place('.wrapper, .card', { width: 800 })

    expect(cardWidthsOnScreen().wideLoneCards).toEqual([])
  })

  it('passes at 42rem, beside another card, or holding a list of rows', () => {
    document.body.innerHTML = `<div role="tabpanel" id="narrow">${WORDS_CARD}</div><div role="tabpanel" id="pair">${WORDS_CARD}${WORDS_CARD}</div><div role="tabpanel" id="list">${LIST_CARD}</div>`
    place('#narrow .card', { width: 672 })
    place('#pair .card, #list .card', { width: 800 })

    expect(cardWidthsOnScreen().wideLoneCards).toEqual([])
  })
})

describe('a card of figures alone in its row', () => {
  function page(cards: string): void {
    document.body.innerHTML = `<main><section><header class="page-header"><h1 data-testid="screen-title">Entries</h1></header>${cards}</section></main>`
    place('.page-header', { width: 1100, height: 40 })
  }

  it('fails held more than 16 px narrower than the page from a 1024 px window, when its rows are ListRows outside a row-list', () => {
    page(LIST_CARD)
    place('.card', { width: 672, top: 60 })

    expect(cardWidthsOnScreen().narrowFigureCards).toEqual(['"Entries", a card of figures alone in its row, is 672 px wide on a page 1100 px wide'])
  })

  it('passes once it spans the page, and below a 1024 px window', () => {
    page(LIST_CARD)
    place('.card', { width: 1090, top: 60 })
    expect(cardWidthsOnScreen().narrowFigureCards).toEqual([])

    place('.card', { width: 672, top: 60 })
    widenWindow(800)
    expect(cardWidthsOnScreen().narrowFigureCards).toEqual([])
  })

  it('passes beside another card, in a dashboard grid, or holding only words and fields', () => {
    page(`<div class="pair">${LIST_CARD}${WORDS_CARD}</div><div data-layout="cards">${LIST_CARD}</div><div class="words">${WORDS_CARD}</div>`)
    place('.pair .card', { width: 540, top: 60 })
    place('[data-layout] .card', { width: 540, top: 200 })
    place('.words .card', { width: 672, top: 340 })

    expect(cardWidthsOnScreen().narrowFigureCards).toEqual([])
  })

  it('passes a step of a set-up held to 42rem, though it lists ListRows', () => {
    page('<section data-app-card data-step="make" class="card"><header><h2>Make your application</h2></header><ul><li data-list-row>Name</li></ul></section>')
    place('.card', { width: 672, top: 60 })

    expect(cardWidthsOnScreen().narrowFigureCards).toEqual([])
  })
})
