// @vitest-environment jsdom
import { createApp, h } from 'vue'
import { createMemoryHistory, createRouter, RouterView } from 'vue-router'
import { describe, expect, it } from 'vitest'

import { holdTransaction, takeTransaction, useHeldTransactionPage } from '../src/apps/investments/transactions/presentation/heldTransaction'
import type { HeldTransaction } from '../src/apps/investments/transactions/presentation/heldTransaction'
import { textsOf } from '../src/apps/investments/transactions/domain/transactionDraft'
import { workedPortfolio } from './fixtures/investments'
import { civil } from './fixtures/ledger'

const TRANSACTION_PAGE = '/investments/transaction/new?happened=buy'

const OPENED = { texts: textsOf(null, { happened: 'buy', instrument: null, today: civil('2026-10-29') }, workedPortfolio()), rateTyped: false, key: 'key' }
const HELD: HeldTransaction = { page: TRANSACTION_PAGE, form: { ...OPENED, texts: { ...OPENED.texts, note: 'Typed before the new holding' } }, opened: OPENED }

/** The transaction's page, a holding's add page opened for it, and the Holdings list a menu leads to, in a router of their own. */
async function addPageFor(): Promise<{ readonly go: (to: string) => Promise<void>; readonly unmount: () => void }> {
  const blank = { render: () => h('div') }
  const addPage = {
    setup() {
      useHeldTransactionPage()
      return () => h('div')
    },
  }
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/investments/transaction/new', component: blank },
      { path: '/investments/holding/new', component: addPage },
      { path: '/investments/holdings', component: blank },
    ],
  })
  await router.push(TRANSACTION_PAGE)
  holdTransaction(HELD)
  await router.push('/investments/holding/new?for=instrument')
  const app = createApp(RouterView)
  app.use(router)
  app.mount(document.createElement('div'))
  await router.isReady()
  return {
    go: async (to) => {
      await router.push(to)
    },
    unmount: () => app.unmount(),
  }
}

describe('a transaction held while a holding is added for it', () => {
  it('waits for its page when the add page goes back to it', async () => {
    const page = await addPageFor()

    await page.go(TRANSACTION_PAGE)

    expect(takeTransaction(TRANSACTION_PAGE)?.form.texts.note).toBe('Typed before the new holding')
    page.unmount()
  })

  it('goes when the add page is left for another page, so a later Add transaction starts afresh', async () => {
    const page = await addPageFor()

    await page.go('/investments/holdings')
    await page.go(TRANSACTION_PAGE)

    expect(takeTransaction(TRANSACTION_PAGE)).toBeNull()
    page.unmount()
  })
})
