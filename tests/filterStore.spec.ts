import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import type { Router } from 'vue-router'

import { bindFiltersToRouter, useFilters } from '../src/apps/company/filters/application/filterStore'
import { DEFAULT_FILTERS } from '../src/apps/company/filters/domain/filterState'

const SCREEN = { render: () => null }

let router: Router
let unbind: () => void

async function routerAt(location: string): Promise<Router> {
  const created = createRouter({
    history: createMemoryHistory(),
    routes: [
      '/company',
      '/company/transactions',
      '/company/analysis',
      '/company/invoicing',
      '/company/owner',
      '/company/start',
      '/company/settings',
      '/company/category',
      '/company/label',
      '/company/label/new',
      '/company/label/edit',
      '/company/account/new',
      '/company/account/edit',
      '/company/rule',
      '/company/rule/new',
      '/company/rule/edit',
      '/company/tax-rule',
      '/company/transaction',
      '/company/transaction/split',
      '/company/recipe',
      '/company/recipe/new',
      '/company/recipe/edit',
      '/company/client',
      '/company/invoice',
      '/company/advance',
      '/company/advance/new',
      '/company/advance/edit',
      '/company/loan',
      '/company/employee',
      '/company/employee/new',
      '/company/employee/edit',
      '/company/asset',
      '/company/asset/new',
      '/company/asset/edit',
      '/company/grant',
      '/company/grant/new',
      '/company/grant/edit',
      '/settings',
    ].map((path) => ({
      path,
      component: SCREEN,
    })),
  })
  await created.push(location)
  await created.isReady()
  return created
}

beforeEach(async () => {
  router = await routerAt('/company')
  unbind = bindFiltersToRouter(router)
  await useFilters().setFilters(DEFAULT_FILTERS)
})

afterEach(() => {
  unbind()
})

describe('filter store', () => {
  it('takes its state from a shared link', async () => {
    unbind()
    router = await routerAt('/company/analysis?p=l3&acc=erste&b=operating')
    unbind = bindFiltersToRouter(router)

    expect(useFilters().filters.value).toMatchObject({ period: { preset: 'l3' }, accounts: ['erste'], buckets: ['operating'] })
  })

  it('writes a change into the query and keeps keys it does not own', async () => {
    await router.replace({ query: { theme: 'dark' } })

    await useFilters().setFilters({ ...DEFAULT_FILTERS, categories: ['travel'] })

    expect(router.currentRoute.value.query).toEqual({ theme: 'dark', cat: 'travel' })
  })

  it('keeps the filters across a plain navigation to another screen', async () => {
    await useFilters().setFilters({ ...DEFAULT_FILTERS, accounts: ['erste'] })

    await router.push('/company/owner')
    await new Promise((resolve) => setTimeout(resolve, 0))

    expect(router.currentRoute.value.fullPath).toBe('/company/owner?acc=erste')
    expect(useFilters().filters.value.accounts).toEqual(['erste'])
  })

  it("keeps the filters out of the address of the company's Settings, Kuna settings and onboarding, and back on the next company screen", async () => {
    await useFilters().setFilters({ ...DEFAULT_FILTERS, accounts: ['erste'] })

    await router.push('/company/settings?tab=tax-rules')
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(router.currentRoute.value.fullPath).toBe('/company/settings?tab=tax-rules')

    await router.push('/settings')
    await router.push('/company/start?step=home')
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(router.currentRoute.value.fullPath).toBe('/company/start?step=home')

    await router.push('/company/invoicing')
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(router.currentRoute.value.fullPath).toBe('/company/invoicing?acc=erste')
  })

  it('keeps the period out of the address of a category page and a label page, which count every month', async () => {
    await useFilters().setFilters({ ...DEFAULT_FILTERS, accounts: ['erste'] })

    await router.push('/company/category?category=travel')
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(router.currentRoute.value.fullPath).toBe('/company/category?category=travel')

    await router.push('/company/label?label=trip')
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(router.currentRoute.value.fullPath).toBe('/company/label?label=trip')
  })

  it("keeps the period out of the address of an import recipe's page and the pages that add and edit one, which no period changes", async () => {
    await useFilters().setFilters({ ...DEFAULT_FILTERS, accounts: ['erste'] })

    for (const location of ['/company/recipe?recipe=example-bank', '/company/recipe/new', '/company/recipe/edit?recipe=example-bank']) {
      await router.push(location)
      await new Promise((resolve) => setTimeout(resolve, 0))
      expect(router.currentRoute.value.fullPath).toBe(location)
    }
  })

  it("keeps the period out of the address of a client's page, which counts every month", async () => {
    await useFilters().setFilters({ ...DEFAULT_FILTERS, accounts: ['erste'] })

    await router.push('/company/client?client=northwind')
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(router.currentRoute.value.fullPath).toBe('/company/client?client=northwind')
  })

  it("keeps the period out of the address of an invoice's page, which shows the invoice whatever the period", async () => {
    await useFilters().setFilters({ ...DEFAULT_FILTERS, accounts: ['erste'] })

    await router.push('/company/invoice?invoice=northwind-7')
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(router.currentRoute.value.fullPath).toBe('/company/invoice?invoice=northwind-7')
  })

  it("keeps the period out of the address of an owner advance's page and the pages that add and edit one, which show the advance whatever the period", async () => {
    await useFilters().setFilters({ ...DEFAULT_FILTERS, accounts: ['erste'] })

    await router.push('/company/advance/new?payment=row-12')
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(router.currentRoute.value.fullPath).toBe('/company/advance/new?payment=row-12')

    await router.push('/company/advance?advance=train-tickets')
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(router.currentRoute.value.fullPath).toBe('/company/advance?advance=train-tickets')

    await router.push('/company/advance/edit?advance=train-tickets')
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(router.currentRoute.value.fullPath).toBe('/company/advance/edit?advance=train-tickets')
  })

  it("keeps the period out of the address of a loan to the owner's page, which counts every repayment whatever the period", async () => {
    await useFilters().setFilters({ ...DEFAULT_FILTERS, accounts: ['erste'] })

    await router.push('/company/loan?loan=row-12')
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(router.currentRoute.value.fullPath).toBe('/company/loan?loan=row-12')
  })

  it("keeps the period out of the address of an employee's page and the pages that add and edit one, which count every payday whatever the period", async () => {
    await useFilters().setFilters({ ...DEFAULT_FILTERS, accounts: ['erste'] })

    await router.push('/company/employee/new')
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(router.currentRoute.value.fullPath).toBe('/company/employee/new')

    await router.push('/company/employee?employee=ana')
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(router.currentRoute.value.fullPath).toBe('/company/employee?employee=ana')

    await router.push('/company/employee/edit?employee=ana')
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(router.currentRoute.value.fullPath).toBe('/company/employee/edit?employee=ana')
  })

  it("keeps the period out of the address of an asset's and a grant's page and the pages that add and edit each, which count every month whatever the period", async () => {
    await useFilters().setFilters({ ...DEFAULT_FILTERS, accounts: ['erste'] })

    for (const location of [
      '/company/asset/new',
      '/company/asset?asset=laptop-id',
      '/company/asset/edit?asset=laptop-id',
      '/company/grant/new',
      '/company/grant?grant=startup-grant',
      '/company/grant/edit?grant=startup-grant',
    ]) {
      await router.push(location)
      await new Promise((resolve) => setTimeout(resolve, 0))
      expect(router.currentRoute.value.fullPath).toBe(location)
    }
  })

  it("keeps the period out of the address of a rule's or a tax rule's page, of the pages that add and edit a label, an account or a rule and of a bank row's split page, which no period changes", async () => {
    await useFilters().setFilters({ ...DEFAULT_FILTERS, accounts: ['erste'] })

    for (const location of [
      '/company/label/new',
      '/company/label/edit?label=berlin-id',
      '/company/account/new',
      '/company/account/edit?account=main',
      '/company/rule?rule=accountant',
      '/company/tax-rule?rule=hr.cit.rate',
      '/company/rule/new?row=row-12',
      '/company/rule/edit?rule=accountant',
      '/company/transaction/split?transaction=row-12',
    ]) {
      await router.push(location)
      await new Promise((resolve) => setTimeout(resolve, 0))
      expect(router.currentRoute.value.fullPath).toBe(location)
    }
  })

  it('opens a drill on its screen with the filters narrowed', async () => {
    await useFilters().setFilters({ ...DEFAULT_FILTERS, accounts: ['erste'] })

    await router.push(useFilters().drillLocation({ filters: { period: { preset: 'l3' }, buckets: ['taxes'] } })!)

    expect(router.currentRoute.value.path).toBe('/company/transactions')
    expect(router.currentRoute.value.query).toEqual({ p: 'l3', acc: 'erste', b: 'taxes' })
  })

  it('opens a drill on Transactions without the tab of the page it starts from', async () => {
    await router.push('/company/invoicing?tab=plan&year=2026')
    await useFilters().setFilters(DEFAULT_FILTERS)

    expect(useFilters().drillLocation({ filters: { buckets: ['taxes'] } })).toEqual({
      path: '/company/transactions',
      query: { year: '2026', p: 'l12', b: 'taxes' },
    })
  })

  it('writes the period into a drill link, so following it sets the filters even at their defaults', async () => {
    await useFilters().setFilters({ ...DEFAULT_FILTERS, period: { preset: 'l3' } })

    expect(useFilters().drillLocation({ filters: { period: { preset: 'l12' } } })).toEqual({
      path: '/company/transactions',
      query: { p: 'l12' },
    })
  })

  it('stays put when no row is behind the figure', async () => {
    await useFilters().setFilters({ ...DEFAULT_FILTERS, buckets: ['income'] })

    expect(useFilters().drillLocation({ filters: { buckets: ['taxes'] } })).toBeNull()
  })
})
