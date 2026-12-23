// @vitest-environment jsdom
import { createApp, h } from 'vue'
import { createMemoryHistory, createRouter, RouterView } from 'vue-router'
import { describe, expect, it } from 'vitest'

import { holdPage, pickForHeldPage, takeHeldPage, useHeldPage } from '../src/shared/ui/heldPage'
import type { HeldWayBack } from '../src/shared/ui/heldPage'

const TYPED_PAGE = '/typed/new?kind=first'

interface TypedForm {
  readonly note: string
  readonly owner: string
}

const OPENED: TypedForm = { note: '', owner: '' }

/** The typed page, an add page opened for its owner field, and a list a menu leads to, in a router of their own. */
async function addPageFor(): Promise<{ readonly go: (to: string) => Promise<void>; readonly unmount: () => void; readonly wayBack: () => HeldWayBack | null }> {
  const blank = { render: () => h('div') }
  let wayBack: HeldWayBack | null = null
  const addPage = {
    setup() {
      wayBack = useHeldPage()
      return () => h('div')
    },
  }
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/typed/new', component: blank },
      { path: '/owner/new', component: addPage },
      { path: '/owners', component: blank },
    ],
  })
  await router.push(TYPED_PAGE)
  holdPage({
    page: TYPED_PAGE,
    label: 'Back to the typed page',
    form: { ...OPENED, note: 'Typed before the new owner' },
    opened: OPENED,
    fields: ['owner'],
    picked: (form, field, id) => ({ ...form, [field]: id }),
  })
  await router.push('/owner/new?for=owner')
  const app = createApp(RouterView)
  app.use(router)
  app.mount(document.createElement('div'))
  await router.isReady()
  return {
    go: async (to) => {
      await router.push(to)
    },
    unmount: () => app.unmount(),
    wayBack: () => wayBack,
  }
}

describe('a page held while a record is added for one of its fields', () => {
  it('gives the add page its way back and waits for its page when the add page goes back to it', async () => {
    const page = await addPageFor()

    expect(page.wayBack()).toEqual({ page: TYPED_PAGE, label: 'Back to the typed page' })
    await page.go(TYPED_PAGE)

    expect(takeHeldPage<TypedForm>(TYPED_PAGE)?.form.note).toBe('Typed before the new owner')
    page.unmount()
  })

  it('comes back with the new record in the field it was added for and nothing put into a field it does not have', async () => {
    const page = await addPageFor()

    pickForHeldPage('other', 'not-picked')
    pickForHeldPage('owner', 'new-owner')
    await page.go(TYPED_PAGE)

    expect(takeHeldPage<TypedForm>(TYPED_PAGE)?.form).toEqual({ note: 'Typed before the new owner', owner: 'new-owner' })
    page.unmount()
  })

  it('goes when the add page is left for another page, so a later visit starts afresh', async () => {
    const page = await addPageFor()

    await page.go('/owners')
    await page.go(TYPED_PAGE)

    expect(takeHeldPage(TYPED_PAGE)).toBeNull()
    page.unmount()
  })
})
