// @vitest-environment jsdom
import { beforeAll, describe, expect, it } from 'vitest'
import type { Router } from 'vue-router'

import { COMPANY_MOVED_SCREENS } from '../src/apps/company/movedScreens'
import { MARKED_TAX_RULE } from '../src/apps/company/packs/hr-doo/ruleset/presentation/taxRuleLinks'
import { SPENDING_MOVED_SCREENS } from '../src/apps/spending/movedScreens'
import type { AppContribution } from '../src/shared/app/appContribution'
import { installApp } from '../src/shell/routing/appRegistry'
import { createAppRouter } from '../src/shell/routing/router'

const BLANK = () => Promise.resolve({ render: () => null })

/** The spending app as the router reads it: Settings, the Sorting screen its old addresses now open, and its moved addresses. */
const spending = {
  id: 'spending',
  name: 'Spending',
  install: () => Promise.resolve(),
  screens: [
    { path: '/spending/sorting', title: 'Sorting', icon: 'i-lucide-tags', component: BLANK },
    { path: '/spending/settings', title: 'Settings', icon: 'i-lucide-settings', component: BLANK },
  ],
  moved: SPENDING_MOVED_SCREENS,
  startPath: '/spending/start',
} as unknown as AppContribution

/** The company app as the router reads it: Settings, the Sorting and Accounts screens its old addresses now open, and its moved addresses. */
const company = {
  id: 'company',
  name: 'Company',
  install: () => Promise.resolve(),
  screens: [
    { path: '/company/sorting', title: 'Sorting', icon: 'i-lucide-tags', component: BLANK },
    { path: '/company/rule', title: 'Rule', icon: 'i-lucide-list-ordered', component: BLANK },
    { path: '/company/tax-rule', title: 'Tax rule', icon: 'i-lucide-scale', component: BLANK },
    { path: '/company/accounts', title: 'Accounts', icon: 'i-lucide-landmark', component: BLANK },
    { path: '/company/settings', title: 'Settings', icon: 'i-lucide-settings', component: BLANK },
  ],
  moved: [...COMPANY_MOVED_SCREENS, MARKED_TAX_RULE],
  startPath: '/company/start',
} as unknown as AppContribution

let router: Router

beforeAll(async () => {
  // jsdom has no scrolling, and a new screen opens at its top.
  window.scrollTo = () => undefined
  await installApp(spending)
  await installApp(company)
  router = createAppRouter()
})

async function landingOf(address: string) {
  await router.push(address)
  const { path, query, hash } = router.currentRoute.value
  return { path, query, hash }
}

describe("an old link to Spending's labels or rules", () => {
  it('opens the Labels tab of Sorting from the old Labels screen, with the query it came with', async () => {
    expect(await landingOf('/spending/labels')).toEqual({ path: '/spending/sorting', query: { tab: 'labels' }, hash: '' })
    expect(await landingOf('/spending/labels?label=renovation')).toEqual({ path: '/spending/sorting', query: { label: 'renovation', tab: 'labels' }, hash: '' })
  })

  it("opens the Rules tab of Sorting from Settings' old Rules tab, with the query it came with", async () => {
    expect(await landingOf('/spending/settings?tab=rules')).toEqual({ path: '/spending/sorting', query: { tab: 'rules' }, hash: '' })
    expect(await landingOf('/spending/settings?tab=rules&category=fuel')).toEqual({ path: '/spending/sorting', query: { tab: 'rules', category: 'fuel' }, hash: '' })
  })

  it("leaves Settings' other tabs where they are", async () => {
    expect(await landingOf('/spending/settings?tab=bank-sync')).toEqual({ path: '/spending/settings', query: { tab: 'bank-sync' }, hash: '' })
    expect(await landingOf('/spending/settings')).toEqual({ path: '/spending/settings', query: {}, hash: '' })
  })
})

describe("an old link to Company's labels, categories, rules or accounts", () => {
  it('opens the Labels tab of Sorting from the old Labels screen, without the filters Sorting does not read', async () => {
    expect(await landingOf('/company/labels')).toEqual({ path: '/company/sorting', query: { tab: 'labels' }, hash: '' })
    expect(await landingOf('/company/labels?p=l12&cat=fuel&theme=dark')).toEqual({ path: '/company/sorting', query: { theme: 'dark', tab: 'labels' }, hash: '' })
  })

  it("opens Sorting on its first tab, Categories, from Settings' old Categories tab, without the tab", async () => {
    expect(await landingOf('/company/settings?tab=categories')).toEqual({ path: '/company/sorting', query: {}, hash: '' })
  })

  it("opens the Rules tab of Sorting from Settings' old Category rules tab, or the page of the rule it names", async () => {
    expect(await landingOf('/company/settings?tab=category-rules')).toEqual({ path: '/company/sorting', query: { tab: 'rules' }, hash: '' })
    expect(await landingOf('/company/settings?tab=category-rules&rule=accountant')).toEqual({ path: '/company/rule', query: { rule: 'accountant' }, hash: '' })
  })

  it("opens a rule's page from an old link that marked it on Sorting's Rules tab, and leaves the Rules tab without one where it is", async () => {
    expect(await landingOf('/company/sorting?tab=rules&rule=accountant')).toEqual({ path: '/company/rule', query: { rule: 'accountant' }, hash: '' })
    expect(await landingOf('/company/sorting?tab=rules&category=fuel')).toEqual({ path: '/company/sorting', query: { tab: 'rules', category: 'fuel' }, hash: '' })
  })

  it("opens Accounts from Settings' old Accounts tab, without the tab", async () => {
    expect(await landingOf('/company/settings?tab=accounts')).toEqual({ path: '/company/accounts', query: {}, hash: '' })
  })

  it("leaves Settings' other tabs where they are", async () => {
    expect(await landingOf('/company/settings?tab=assistant')).toEqual({ path: '/company/settings', query: { tab: 'assistant' }, hash: '' })
  })

  it("opens a tax rule's page from an old link that marked it on Settings' Tax rules tab, and leaves the tab without one where it is", async () => {
    expect(await landingOf('/company/settings?tab=tax-rules&rule=hr.cit.rate')).toEqual({ path: '/company/tax-rule', query: { rule: 'hr.cit.rate' }, hash: '' })
    expect(await landingOf('/company/settings?tab=tax-rules')).toEqual({ path: '/company/settings', query: { tab: 'tax-rules' }, hash: '' })
  })
})
