// @vitest-environment jsdom
import { createApp, shallowRef } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { describe, expect, it } from 'vitest'

import { useHeldRecord } from '../src/shared/ui/detailsPage'

interface Shown {
  readonly id: string
  readonly payee: string
}

async function heldRecord(named: { value: Shown | null }, holding: { value: boolean }) {
  const router = createRouter({ history: createMemoryHistory(), routes: ['/spending/entry', '/spending/transactions'].map((path) => ({ path, component: { render: () => null } })) })
  await router.push('/spending/entry?entry=bakery')
  const app = createApp({}).use(router)
  return {
    router,
    held: app.runWithContext(() =>
      useHeldRecord(
        () => named.value,
        () => holding.value,
      ),
    ),
  }
}

describe("a details page's record", () => {
  it('shows the copy the books read again after a write that keeps the record', async () => {
    const named = shallowRef<Shown | null>({ id: 'bakery', payee: 'Bakery' })
    const { held } = await heldRecord(named, shallowRef(false))

    named.value = { id: 'bakery', payee: 'Corner bakery' }

    expect(held.record.value).toEqual({ id: 'bakery', payee: 'Corner bakery' })
  })

  it('keeps the last record shown while holding, and lets it go once holding ends', async () => {
    const named = shallowRef<Shown | null>({ id: 'bakery', payee: 'Bakery' })
    const holding = shallowRef(true)
    const { held } = await heldRecord(named, holding)

    named.value = null
    expect(held.record.value).toEqual({ id: 'bakery', payee: 'Bakery' })

    holding.value = false
    expect(held.record.value).toBeNull()
  })

  it('keeps the record shown once the page leaves, though nothing names it any more', async () => {
    const named = shallowRef<Shown | null>({ id: 'bakery', payee: 'Bakery' })
    const { router, held } = await heldRecord(named, shallowRef(false))

    held.leave('/spending/transactions')
    named.value = null

    expect(held.record.value).toEqual({ id: 'bakery', payee: 'Bakery' })
    await router.isReady()
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(router.currentRoute.value.path).toBe('/spending/transactions')
  })
})
