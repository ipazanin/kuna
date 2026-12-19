import { en as sharedEnglish } from '../../src/shared/app/words.ts'
import { en as homeEnglish, hr as homeCroatian } from '../../src/shell/home/words.ts'
import { en as settingsEnglish, hr as settingsCroatian } from '../../src/shell/settings/words.ts'
import { en as shellEnglish, hr as shellCroatian } from '../../src/shell/ui/words.ts'
import { cutTextTouchStep } from './cutTextFlows.mjs'
import { toast } from './flowHelpers.mjs'
import { openScreen } from './openScreen.mjs'
import { delay, motionsEnded, pressSelector } from './pressing.mjs'
import { openRowMenu, rowMenuTouchStep } from './rowMenuFlows.mjs'
import { settleCharts } from './settleCharts.mjs'
import { expect, hashOf, inspect, stepList, topBarTitle, touchOpeners, waitForText, waitForTitle } from './touchHelpers.mjs'
import { screenshotWholePage } from './wholePage.mjs'

/** The sample Spending file's Food group and its Groceries, `?spending=sample`, which this month has spent on. */
const SAMPLE_FOOD = 'fa4e3000-0000-4000-8000-000000000001'
const SAMPLE_GROCERIES = 'fa4e3000-0000-4000-8000-000000000002'

/**
 * The top bar and the drawer on Company's Overview, the home and its cards, a first screen's chart and newest entries, rows that open a page,
 * and Net worth with each part opening its app.
 */
export function shellOpeningTouchSteps({ page, width, shoot, shots, BASE }) {
  const { steps, step } = stepList()
  const { open, openFreshBrowser } = touchOpeners(BASE)

  step('overview', '#/company', async () => {
    await open(page, '#/company', 'Overview')
    await settleCharts(page)
    await shoot('overview')
  })

  step('top-bar', '#/company', async () => {
    await expect(topBarTitle(page), (title) => title === 'Overview', 'the top bar does not name the screen')
    await expect(
      page.evaluate(() => {
        const bar = document.querySelector('header')
        const menu = bar?.querySelector('[data-testid="open-navigation"]')?.getBoundingClientRect()
        const button = bar?.querySelector('[data-testid="sync-button"]')
        const sync = button?.getBoundingClientRect()
        return {
          menuAtLeft: menu !== undefined && menu.left < 24,
          syncAtRight: sync !== undefined && sync.right > window.innerWidth - 24,
          height: Math.round(sync?.height ?? 0),
          time: button?.textContent?.trim() ?? '',
          name: button?.getAttribute('aria-label') ?? '',
        }
      }),
      (bar) => bar.menuAtLeft && bar.syncAtRight && bar.height === 44 && / ago$|^just now$|^yesterday$|^on /.test(bar.time) && bar.name.startsWith(`Synced ${bar.time}, `),
      'the top bar does not hold the menu at the left and one 44 px Sync button with the time since the last sync at the right',
    )
  })

  step('drawer', '#/company', async () => {
    await openDrawer(page)
    await expect(
      page.evaluate(() => document.querySelector('[role="dialog"] a[aria-current="page"]')?.textContent?.trim() ?? null),
      (current) => current === 'Overview',
      'the drawer does not mark the current screen',
    )
    await expect(
      page.evaluate((homeLink) => {
        const drawer = document.querySelector('[role="dialog"]')
        const links = [...(drawer?.querySelectorAll('[data-testid="nav-app-link"]') ?? [])]
        return {
          home: drawer?.querySelector('a') === drawer?.querySelector('[data-testid="home-link"]') && drawer?.querySelector('[data-testid="home-link"]')?.getAttribute('aria-label') === homeLink,
          apps: links.map((link) => link.querySelector('[data-testid="nav-label"]')?.textContent?.trim()),
          open: [...(drawer?.querySelectorAll('[data-testid="nav-app"]:has([data-testid="nav-entries"]) [data-testid="nav-label"]') ?? [])][0]?.textContent?.trim(),
          lastPage: [...(drawer?.querySelectorAll('[data-testid="nav-entries"] a') ?? [])].at(-1)?.textContent?.trim(),
          homeEntry: drawer?.querySelector('[data-testid="nav-home"]')?.textContent?.trim(),
          netWorth: drawer?.querySelector('[data-testid="nav-net-worth"]')?.textContent?.trim(),
          kunaSettings: drawer?.querySelector('[data-testid="nav-kuna-settings"]')?.textContent?.trim(),
          oneLine: [...(drawer?.querySelectorAll('nav [data-testid="nav-label"]') ?? [])].every((label) => label.getBoundingClientRect().height <= parseFloat(getComputedStyle(label).lineHeight) + 1),
        }
      }, sharedEnglish.homeLink),
      (drawer) =>
        drawer.home &&
        JSON.stringify(drawer.apps) === JSON.stringify(['Company']) &&
        drawer.open === 'Company' &&
        drawer.lastPage === 'Settings' &&
        drawer.homeEntry === homeEnglish.title &&
        drawer.netWorth === 'Net worth' &&
        drawer.kunaSettings === settingsEnglish.menu &&
        drawer.oneLine,
      'the drawer does not start with the link home and hold Company, the one app set up, with its pages open between Home and Net worth and Kuna settings, each name on one line',
    )
    await inspect(page, `${width}px drawer open`)
    await shoot('drawer-open')
    for (let press = 0; press < 12; press += 1) await page.keyboard.press('Tab')
    await expect(
      page.evaluate(() => document.querySelector('[role="dialog"]')?.contains(document.activeElement) ?? false),
      (inside) => inside,
      'Tab moved focus out of the open drawer',
    )
    await page.keyboard.press('Escape')
    await drawerClosed(page)

    await openDrawer(page)
    await page.touchscreen.tap(width - 16, 400)
    await drawerClosed(page)

    await page.evaluate(() => window.scrollTo(0, 600))
    await openDrawer(page)
    const link = await waitForText(page, '[role="dialog"] a', 'Transactions')
    await link.tap()
    await waitForTitle(page, 'Transactions')
    await drawerClosed(page)
    await expect(topBarTitle(page), (title) => title === 'Transactions', 'the top bar kept the previous screen title')
    await expect(
      page.evaluate(() => window.location.hash),
      (address) => address.includes('tab=review'),
      'the Transactions item, with rows waiting, did not open the To review tab',
    )
    await expect(
      page.evaluate(() => document.querySelector('[data-testid="screen-title"]').getBoundingClientRect().top - document.querySelector('header').getBoundingClientRect().bottom),
      (gap) => gap >= 0,
      'the new screen opened with its heading under the top bar',
    )
  })

  // The drawer ends with the company's footer, whose logo and name open its address, Privacy and Terms, each a thumb's size.
  step('drawer-footer', '#/company', async () => {
    await openDrawer(page)
    await expect(
      page.evaluate(() => {
        const footer = document.querySelector('[role="dialog"] [data-testid="company-footer"]')
        const nav = document.querySelector('[role="dialog"] nav')
        return footer !== null && nav !== null && footer.getBoundingClientRect().top >= nav.getBoundingClientRect().bottom - 1 && footer.getBoundingClientRect().bottom <= window.innerHeight
      }),
      (last) => last,
      'the drawer does not end with the footer on screen',
    )
    await page.tap('[role="dialog"] [data-testid="company-footer-open"]')
    await page.waitForSelector('[data-testid="company-footer-lines"]', { visible: true, timeout: 5_000 })
    await delay(300)
    await inspect(page, `${width}px drawer footer open`)
    await shoot('drawer-footer')
    await page.keyboard.press('Escape')
    await page.waitForSelector('[data-testid="company-footer-lines"]', { hidden: true, timeout: 5_000 })
    await page.keyboard.press('Escape')
    await drawerClosed(page)
    await expect(
      page.evaluate(() => document.querySelector('[data-testid="skip-link"]').getBoundingClientRect().width),
      (skipWidth) => skipWidth <= 1,
      'the skip link shows without focus, in the way of a thumb',
    )
  })

  // The arrow shows Loans' pages with the drawer still open and Company's closed under its count. A tap on one of them closes the drawer on that page, and on a short phone the drawer opens with the current page in view.
  step('drawer-peek', '#/company', async () => {
    await openScreen(page, `${BASE}?theme=dark&loans=sample&load=${Date.now()}#/company`, { waitUntil: 'networkidle0' })
    await waitForTitle(page, 'Overview')
    await openDrawer(page)
    await (await page.waitForSelector('[role="dialog"] [data-testid="nav-app-link"][data-app="company"]')).tap()
    await drawerClosed(page).catch(() => {
      throw new Error('a tap on the row of the app on screen left the drawer open')
    })
    await delay(300)
    await openDrawer(page)
    await (await page.waitForSelector('[role="dialog"] a[aria-current="page"]')).tap()
    await drawerClosed(page).catch(() => {
      throw new Error('a tap on the lit page left the drawer open')
    })
    await delay(300)
    await openDrawer(page)
    await (await page.waitForSelector('[role="dialog"] [data-testid="nav-arrow"][data-app="loans"]')).tap()
    await delay(300)
    await page.touchscreen.tap(width - 16, 400)
    await drawerClosed(page)
    await delay(300)
    await openDrawer(page)
    await expect(
      page.evaluate(() => ({
        company: document.querySelector('[data-testid="nav-arrow"][data-app="company"]')?.getAttribute('aria-expanded'),
        loans: document.querySelector('[data-testid="nav-arrow"][data-app="loans"]')?.getAttribute('aria-expanded'),
      })),
      (arrows) => arrows.company === 'true' && arrows.loans === 'false',
      'a peek outlived the drawer that showed it',
    )
    const arrow = await page.waitForSelector('[role="dialog"] [data-testid="nav-arrow"][data-app="loans"]')
    await expect(
      arrow.evaluate((button) => {
        const box = button.getBoundingClientRect()
        return { width: box.width, height: box.height, expanded: button.getAttribute('aria-expanded'), name: button.getAttribute('aria-label') }
      }),
      (button) => button.width >= 44 && button.height >= 44 && button.expanded === 'false' && button.name === 'Pages of Loans',
      "Loans' arrow in the drawer is under 44 px, or is not named and closed",
    )
    await arrow.tap()
    await delay(300)
    await expect(
      page.evaluate(() => ({
        drawer: document.querySelector('[role="dialog"]') !== null,
        hash: window.location.hash,
        expanded: document.querySelector('[data-testid="nav-arrow"][data-app="loans"]')?.getAttribute('aria-expanded'),
        controlled: document.getElementById(document.querySelector('[data-testid="nav-arrow"][data-app="loans"]')?.getAttribute('aria-controls') ?? '') !== null,
        companyCount: document.querySelector('[data-testid="nav-app-link"][data-app="company"] [data-testid="nav-count"]')?.textContent?.trim(),
        title: document.querySelector('[data-testid="top-bar-title"]')?.textContent?.trim(),
      })),
      (peek) => peek.drawer && peek.hash === '#/company' && peek.expanded === 'true' && peek.controlled && Number(peek.companyCount) > 0 && peek.title === 'Overview',
      "the arrow did not show Loans' pages with the drawer open on the same screen and Company closed under its count",
    )
    await inspect(page, `${width}px drawer peek`)
    await shoot('drawer-peek')
    await (await waitForText(page, '[role="dialog"] a', 'Scenarios')).tap()
    await waitForTitle(page, 'Scenarios')
    await drawerClosed(page)
    await expect(hashOf(page), (hash) => hash === '#/loans/scenarios', "a tap on Loans' Scenarios did not open it")
    await page.setViewport({ width, height: 560, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
    await openScreen(page, `${BASE}?theme=dark&load=${Date.now()}#/company/settings`, { waitUntil: 'networkidle0' })
    await waitForTitle(page, 'Settings')
    await openDrawer(page)
    await expect(
      page.evaluate(() => {
        const list = document.querySelector('[role="dialog"] nav > div')
        const current = list?.querySelector('a[aria-current="page"]')?.getBoundingClientRect()
        const box = list?.getBoundingClientRect()
        return current !== undefined && box !== undefined && list.scrollHeight > list.clientHeight && current.top >= box.top - 1 && current.bottom <= box.bottom + 1
      }),
      (inView) => inView,
      'on a short phone the drawer does not open with the current page in view',
    )
    await page.setViewport({ width, height: 800, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
    await page.keyboard.press('Escape')
    await drawerClosed(page)
  })

  // With one app set up the drawer lists it alone with Add an app, in both languages, and Add an app leads to the home's five cards.
  step('drawer-one-app', '#/company', async () => {
    for (const [query, title, company, netWorth, addApp, home] of [
      ['', 'Overview', 'Company', 'Net worth', 'Add an app', homeEnglish.title],
      ['&lang=hr', 'Pregled', 'Tvrtka', 'Neto imovina', 'Dodaj aplikaciju', homeCroatian.title],
    ]) {
      await openScreen(page, `${BASE}?theme=dark${query}&start=drive&load=${Date.now()}#/company`, { waitUntil: 'networkidle0' })
      await waitForTitle(page, title)
      await openDrawer(page)
      await expect(
        page.evaluate(() => {
          const drawer = document.querySelector('[role="dialog"]')
          const add = drawer?.querySelector('[data-testid="nav-add-app"]')
          return {
            apps: [...(drawer?.querySelectorAll('[data-testid="nav-app-link"] [data-testid="nav-label"]') ?? [])].map((label) => label.textContent?.trim()),
            netWorth: drawer?.querySelector('[data-testid="nav-net-worth"]')?.textContent?.trim(),
            add: add?.textContent?.trim(),
            height: add?.getBoundingClientRect().height ?? 0,
          }
        }),
        (drawer) => JSON.stringify(drawer.apps) === JSON.stringify([company]) && drawer.netWorth === netWorth && drawer.add === addApp && drawer.height >= 44,
        `the drawer does not hold ${company} alone with ${netWorth} and a 44 px ${addApp}`,
      )
      await inspect(page, `${width}px drawer with one app${query}`)
      await shoot(`drawer-one-app${query === '' ? '' : '-hr'}`)
      await (await page.waitForSelector('[role="dialog"] [data-testid="nav-add-app"]')).tap()
      await waitForTitle(page, home)
      await drawerClosed(page)
      await expect(
        page.evaluate(() => document.querySelectorAll('[data-testid="home-card"]').length),
        (cards) => cards === 5,
        'the home after Add an app does not show all five cards',
      )
    }
  })

  step('home-top-bar', '#/company', async () => {
    await open(page, '#/company', 'Overview')
    await openDrawer(page)
    await (await page.waitForSelector('[role="dialog"] [data-testid="home-link"]')).tap()
    await waitForTitle(page, homeEnglish.title)
    await drawerClosed(page)
    await expect(
      page.evaluate(() => {
        const bar = document.querySelector('header')
        const sync = bar?.querySelector('[data-testid="sync-button"]')?.getBoundingClientRect()
        const menu = bar?.querySelector('[data-testid="open-navigation"]')?.getBoundingClientRect()
        return {
          menuAtLeft: menu !== undefined && Math.round(menu.height) >= 44 && menu.left < 16,
          title: bar?.querySelector('[data-testid="top-bar-title"]')?.textContent?.trim() ?? null,
          syncAtRight: sync !== undefined && sync.right > window.innerWidth - 24 && Math.round(sync.height) === 44,
          overview: document.querySelector('[data-testid="home-overview"]') !== null,
          settings: document.querySelector('[data-testid="home-kuna-settings"]') !== null,
          apps: document.querySelector('[data-testid="nav-apps"]') !== null,
        }
      }),
      (bar) => bar.menuAtLeft && bar.title === 'Kuna' && bar.syncAtRight && !bar.overview && !bar.settings && !bar.apps,
      'the home top bar does not hold the menu button, Kuna and one 44 px Sync button, with no Net worth or Kuna settings button and no list of apps beside the cards',
    )
    await openDrawer(page)
    await expect(
      page.evaluate(() => {
        const drawer = document.querySelector('[role="dialog"]')
        return { netWorth: drawer?.querySelector('[data-testid="nav-net-worth"]') !== null, kunaSettings: drawer?.querySelector('[data-testid="nav-kuna-settings"]') !== null }
      }),
      (drawer) => drawer.netWorth && drawer.kunaSettings,
      'the home drawer does not hold Net worth and Kuna settings',
    )
    await page.keyboard.press('Escape')
    await drawerClosed(page)
    await shoot('home')
    await (await page.waitForSelector('[data-testid="home-card"][data-app="company"]')).tap()
    await waitForTitle(page, 'Overview')
    await expect(topBarTitle(page), (title) => title === 'Overview', 'the Company card did not open Overview with its name in the top bar')
  })

  step('assets-home-card', '#/', async () => {
    await open(page, `&assets=sample&load=${Date.now()}#/`, homeEnglish.title)
    await (await page.waitForSelector('[data-testid="home-card"][data-app="assets"][data-state="open"]')).tap()
    await waitForTitle(page, 'Overview')
    await expect(hashOf(page), (hash) => hash === '#/assets', 'the Assets card did not open the Assets Overview')
    await page.waitForSelector('[data-testid="assets-value"]')
    await shoot('assets-overview')
  })

  step('spending-home-card', '#/', async () => {
    await open(page, `&spending=sample&load=${Date.now()}#/`, homeEnglish.title)
    await (await page.waitForSelector('[data-testid="home-card"][data-app="spending"][data-state="open"]')).tap()
    await waitForTitle(page, 'Overview')
    await expect(hashOf(page), (hash) => hash === '#/spending', 'the Spending card did not open the Spending Overview')
    await page.waitForSelector('[data-testid="spending-spent"]')
    await shoot('spending-overview')
  })

  // On a phone a tap on the ring only shows its tooltip, so the list beside the ring holds the links.
  step('spending-donut', '#/spending', async () => {
    await open(page, `&spending=sample&load=${Date.now()}#/spending`, 'Overview')
    const legend = '[data-testid="spending-donut"] [data-testid="donut-legend"] a'
    const food = await waitForText(page, legend, 'Food')
    await food.evaluate((element) => element.scrollIntoView({ block: 'center' }))
    await delay(200)
    await food.tap()
    await page.waitForFunction((group) => window.location.hash === `#/spending?group=${group}`, { timeout: 10_000 }, SAMPLE_FOOD)
    await waitForText(page, '[data-testid="spending-donut"] h2', 'Food by category')
    await inspect(page, `${width}px the spending ring on Food`)
    await shoot('spending-donut-food')
    const groceries = await waitForText(page, legend, 'Groceries')
    await groceries.evaluate((element) => element.scrollIntoView({ block: 'center' }))
    await delay(200)
    await groceries.tap()
    await waitForTitle(page, 'Entries')
    await expect(hashOf(page), (hash) => hash.includes(`category=${SAMPLE_GROCERIES}`), 'Groceries on the ring did not open Entries filtered by it')
    await expect(
      page.$$eval('[data-testid="spending-row"]', (rows) => rows.map((row) => row.textContent ?? '')),
      (rows) => rows.length > 0 && rows.every((row) => row.includes('Groceries')),
      'Entries filtered by Groceries lists rows of other categories, or none',
    )
    await shoot('spending-donut-transactions')
    await page.goBack({ waitUntil: 'networkidle0' })
    await page.waitForFunction((group) => window.location.hash === `#/spending?group=${group}`, { timeout: 10_000 }, SAMPLE_FOOD)
    await waitForText(page, '[data-testid="spending-donut"] h2', 'Food by category')
  })

  // A tap in a stacked bar's column but just beside the bar shows the section beside it, as a tap near a dot shows the dot.
  step('stacked-section-snap', '#/spending', async () => {
    await open(page, `&spending=sample&load=${Date.now()}#/spending`, 'Overview')
    const canvas = '[data-testid="spending-months"] .chart-body canvas'
    await (await page.waitForSelector(canvas)).evaluate((element) => element.scrollIntoView({ block: 'center' }))
    await settleCharts(page)
    // The first coloured run along a row just above the axis is the first month's bar, read from the canvas in CSS pixels. The tap
    // lands 26 px right of it, past the 22 px a phone's own pointer reaches around a tap but still in the bar's column.
    const beside = await page.$eval(canvas, (element) => {
      const scale = element.width / element.getBoundingClientRect().width
      const row = Math.round(element.height - 45 * scale)
      const pixels = element.getContext('2d').getImageData(0, row, element.width, 1).data
      const coloured = (x) => Math.max(pixels[x * 4], pixels[x * 4 + 1], pixels[x * 4 + 2]) - Math.min(pixels[x * 4], pixels[x * 4 + 1], pixels[x * 4 + 2]) > 60
      const start = [...Array(element.width).keys()].find(coloured)
      if (start === undefined) return null
      let end = start
      while (end + 1 < element.width && coloured(end + 1)) end += 1
      const box = element.getBoundingClientRect()
      return { x: box.left + (end + 1) / scale + 26, y: box.top + row / scale }
    })
    if (beside === null) throw new Error("no bar drawn on Spending's months by group")
    await page.touchscreen.tap(beside.x, beside.y)
    await expect(
      page
        .waitForFunction(
          () => {
            const tooltip = document.querySelector('.chart-tooltip')
            return tooltip !== null && getComputedStyle(tooltip).display !== 'none' && getComputedStyle(tooltip).visibility !== 'hidden' && tooltip.textContent.includes('€')
          },
          { timeout: 3_000 },
        )
        .then(() => page.$eval('.chart-tooltip', (tooltip) => tooltip.textContent))
        .catch(() => ''),
      (text) => text.includes('2026'),
      'a tap just beside a stacked bar showed no section',
    )
    await shoot('stacked-section-snap')
  })

  // Each first screen's newest entries: Spending's open the entry's page, Investments' the transaction's page, and Company's go to the row on Transactions.
  step('latest-entries', '#/spending', async () => {
    const tapFirst = async (selector) => {
      const row = await page.waitForSelector(selector, { visible: true })
      await row.evaluate((element) => element.scrollIntoView({ block: 'center' }))
      await delay(200)
      await row.tap()
    }
    await open(page, `&spending=sample&load=${Date.now()}#/spending`, 'Overview')
    await tapFirst('[data-testid="spending-latest-row"]')
    await page.waitForSelector('[data-testid="spending-entry-page"] [data-testid="spending-entry-edit"]', { visible: true })
    await expect(hashOf(page), (hash) => hash.startsWith('#/spending/transaction?entry='), "a Spending row did not open the entry's page")
    await shoot('spending-latest-entry')
    await page.goBack()
    await page.waitForSelector('[data-testid="spending-latest-row"]', { visible: true })

    await open(page, `&investments=sample&load=${Date.now()}#/investments`, 'Overview')
    await tapFirst('[data-testid="investments-latest-row"]')
    await page.waitForSelector('[data-testid="transaction-page"] [data-testid="transaction-page-edit"]', { visible: true })
    await expect(hashOf(page), (hash) => hash.startsWith('#/investments/transaction?'), "an Investments row did not open the transaction's page")
    await shoot('investments-latest-record')

    await open(page, '#/company', 'Overview')
    await tapFirst('[data-testid="company-latest-row"]')
    await page.waitForSelector('[data-testid="company-transaction-details"]', { visible: true, timeout: 10_000 }).catch(() => {
      throw new Error('a Company row did not open its page')
    })
    await shoot('company-latest-row')
  })

  // A long press shows a cut text's full text, a tap elsewhere closes it, and a cut text inside a link leaves the press to the link.
  step(
    'cut-text',
    '#/gallery',
    async () => {
      await open(page, '#/gallery', 'Gallery')
      await cutTextTouchStep(page, shoot)
    },
    { within: '#cut-text' },
  )

  // A row of a list that opens a page: an account on Accounts and under Overview's Available, and a completed loan once its card is open.
  step('link-rows', '#/spending/accounts', async () => {
    await open(page, `&spending=sample&load=${Date.now()}#/spending/accounts`, 'Accounts')
    const account = await page.waitForSelector('[data-testid="spending-account-row"]', { visible: true })
    const name = await account.evaluate((element) => element.querySelector('.list-row-title')?.textContent?.trim() ?? '')
    await account.tap()
    await waitForTitle(page, name)
    await shoot('spending-account-from-list')

    await open(page, `&spending=sample&load=${Date.now()}#/spending`, 'Overview')
    const line = await page.waitForSelector('[data-testid="spending-available"] [data-testid="spending-account-line"]', { visible: true })
    const lineName = await line.evaluate((element) => element.querySelector('.list-row-title')?.textContent?.trim() ?? '')
    const lineHeight = await line.evaluate((element) => element.getBoundingClientRect().height)
    if (lineHeight < 44) throw new Error(`the Available tile's line for ${lineName} is ${lineHeight} px tall, under the 44 px a thumb needs`)
    await line.tap()
    await waitForTitle(page, lineName)
    await shoot('spending-account-from-available')

    await open(page, `&loans=sample&load=${Date.now()}#/loans`, 'Overview')
    await (await page.waitForSelector('[data-card="loans.completed"] [data-testid="card-toggle"][aria-expanded="false"]')).tap()
    const loan = await page.waitForSelector('[data-testid="completed-loan"]', { visible: true })
    await loan.evaluate((element) => element.scrollIntoView({ block: 'center' }))
    await delay(200)
    await loan.tap()
    await waitForTitle(page, 'Small loans')
    await shoot('loans-completed-loan')
  })

  // A table row that stands for a record opens it from a tap on a figure of the row, where the room shows the table: one of Company's newest rows, a holding and an account.
  step('record-rows', '#/company', async () => {
    const tapLastCell = async (row) => {
      await row.evaluate((element) => element.scrollIntoView({ block: 'center' }))
      await delay(200)
      await (await row.$('td:last-child')).tap()
    }
    const linkName = (row) => row.evaluate((element) => element.querySelector('th a')?.textContent?.trim() ?? '')
    await page.setViewport({ width: 1024, height: 800, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
    try {
      await open(page, `&load=${Date.now()}#/company`, 'Overview')
      const latest = await page.waitForSelector('[data-testid="company-latest"] tr[data-record-row]', { visible: true })
      const latestName = await linkName(latest)
      await tapLastCell(latest)
      await waitForTitle(page, latestName)

      await open(page, `&investments=sample&load=${Date.now()}#/investments/holdings`, 'Holdings')
      const holding = await page.waitForSelector('tr[data-testid="holding-line"][data-record-row]', { visible: true })
      const holdingName = await linkName(holding)
      await tapLastCell(holding)
      await waitForTitle(page, holdingName)

      await open(page, `&spending=sample&load=${Date.now()}#/spending/accounts`, 'Accounts')
      const account = await page.waitForSelector('tr[data-testid="spending-account-row"][data-record-row]', { visible: true })
      const accountName = await linkName(account)
      await tapLastCell(account)
      await waitForTitle(page, accountName)
      await shoot('record-row-opened')
    } finally {
      await page.setViewport({ width, height: 800, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
      // Phone emulation narrows the layout viewport over a few frames, and the toast list sized to it reaches past the phone's edge until then.
      await page.waitForFunction((phoneWidth) => window.innerWidth === phoneWidth, { timeout: 5_000 }, width)
    }
  })

  // A long press on a payee, an entry and a Company row opens its actions, and Pick there starts picking on that row.
  step('row-menu', '#/spending/payees', () => rowMenuTouchStep(page, open, shoot))

  // A sheet from the bottom opened while a toast shows keeps every one of its controls clear of the toast, which the step's inspect measures.
  step(
    'sheet-under-toast',
    '#/gallery',
    async () => {
      await open(page, '#/gallery', 'Gallery')
      await pressSelector(page, (handle) => handle.tap(), '[data-testid="gallery-error-toast"]')
      await toast(page, 'Not saved')
      await openRowMenu(page, await page.waitForSelector('[data-testid="gallery-row-menu-row"]', { visible: true }), "a row of the gallery's RowMenu")
      await motionsEnded(page)
      await expect(
        page.evaluate(() => document.querySelectorAll('li[data-slot="base"]').length),
        (count) => count > 0,
        'the toast was gone before the sheet opened, so nothing was measured against it',
      )
      await shoot('sheet-under-toast')
    },
    { within: '[role="dialog"]' },
  )

  // The company kept in this browser beside the sample Loans, Investments, Assets and Spending files.
  step('kuna-overview', '#/', async () => {
    await openFreshBrowser(page, '#/', homeEnglish.title, '&loans=sample&investments=sample&assets=sample&spending=sample')
    await openDrawer(page)
    await (await page.waitForSelector('[role="dialog"] [data-testid="nav-net-worth"]')).tap()
    await waitForTitle(page, 'Net worth')
    await drawerClosed(page)
    await expect(hashOf(page), (hash) => hash === '#/overview', 'the home drawer’s Net worth did not open its screen')
    await page.waitForSelector('[data-testid="overview-net"][data-state="ready"]')
    await page.waitForSelector('[data-testid="overview-apart-part"]')
    await expect(
      page.evaluate(() =>
        [
          ...document.querySelectorAll(
            '[data-testid="overview-ring"] [data-testid="donut-legend"] a, [data-testid="overview-lone-part"] a, [data-testid="overview-apart-part"] a, [data-testid="overview-not-set-up"] a',
          ),
        ].map((row) => Math.round(row.getBoundingClientRect().height)),
      ),
      (heights) => heights.length >= 4 && heights.every((height) => height >= 44),
      'a ring’s part or a Set up button on Net worth is under 44 px tall',
    )
    await screenshotWholePage(page, shots.path(`${width}-kuna-overview.png`))
    for (const [label, path, title] of [
      ['Investments value', '#/investments', 'Overview'],
      ['Assets value', '#/assets', 'Overview'],
      ['Bank and cash', '#/spending/accounts', 'Accounts'],
      ['Owed to you', '#/loans', 'Overview'],
      ['Home loan', '#/loans/bank-loan?', 'Home loan'],
    ]) {
      const tile = await waitForText(page, '[data-testid="overview-ring"] [data-testid="donut-legend"] a', label)
      await tile.evaluate((element) => element.scrollIntoView({ block: 'center' }))
      await delay(200)
      await tile.tap()
      await page.waitForFunction((wanted) => (wanted.endsWith('?') ? window.location.hash.startsWith(wanted) : window.location.hash === wanted), { timeout: 10_000 }, path)
      await waitForTitle(page, title)
      await page.goBack({ waitUntil: 'networkidle0' })
      await page.waitForFunction(() => window.location.hash === '#/overview', { timeout: 10_000 })
      await page.waitForSelector('[data-testid="overview-net"][data-state="ready"]')
    }
    const takeOut = await waitForText(page, '[data-testid="overview-apart-part"] a', 'You could take out now')
    await takeOut.evaluate((element) => element.scrollIntoView({ block: 'center' }))
    await delay(200)
    await takeOut.tap()
    await waitForTitle(page, 'Year')
    await expect(hashOf(page), (hash) => hash.includes('tab=pay') && hash.includes('payout=kept-now'), 'You could take out now did not open Year’s Pay tab on the kept profit')
    await waitForText(page, '[data-testid="dividend-capacity"] p', 'Kept profit of the years before')
  })

  return steps
}

/** The theme and language menu in the drawer, with each pick and the way back to English and dark. */
export function themeAndLanguageTouchSteps({ page, width, shoot, BASE }) {
  const { steps, step } = stepList()
  const { open } = touchOpeners(BASE)

  step('theme-and-language', '#/settings', async () => {
    const shown = () => page.evaluate(() => ({ lang: document.documentElement.lang, dark: document.documentElement.classList.contains('dark'), text: document.body.innerText }))
    const openMenu = async () => {
      await openDrawer(page)
      await page.tap('[role="dialog"] [data-testid="theme-and-language"]')
      await page.waitForSelector('[role="menuitemcheckbox"]', { visible: true })
      await delay(300)
    }
    const menuRow = (label) =>
      page.waitForFunction((wanted) => [...document.querySelectorAll('[role="menuitemcheckbox"]')].find((row) => row.textContent?.trim().startsWith(wanted)), { timeout: 5_000 }, label)
    const pickLanguage = async (label) => Promise.all([page.waitForNavigation({ waitUntil: 'networkidle0' }), (await menuRow(label)).asElement().tap()])
    try {
      await open(page, '#/settings', settingsEnglish.menu)
      await expect(shown(), (screen) => screen.lang === 'en' && screen.dark, 'the app did not open in English and dark')
      await openMenu()
      const rows = await page.$$eval('[role="menuitemcheckbox"]', (items) =>
        items.map((row) => ({ text: row.textContent?.trim() ?? '', checked: row.getAttribute('aria-checked') === 'true', height: row.getBoundingClientRect().height })),
      )
      if (rows.length !== 6 || rows.filter((row) => row.checked).length !== 2)
        throw new Error(`the theme and language menu does not list six rows with one checked in each group: ${JSON.stringify(rows)}`)
      const short = rows.filter((row) => row.height < 43.5)
      if (short.length > 0) throw new Error(`rows of the theme and language menu under 44 px: ${JSON.stringify(short)}`)
      await inspect(page, `${width}px theme and language menu`)
      await shoot('theme-and-language-menu')
      await (await menuRow(shellEnglish.themeAndLanguage.themes.light)).asElement().tap()
      await page.waitForFunction(() => !document.querySelector('[role="menu"]'), { timeout: 5_000 })
      await expect(shown(), (screen) => !screen.dark, 'picking Light from the menu did not switch the theme')
      await shoot('theme-and-language-light')
      if (await page.$('[role="dialog"]')) {
        await page.keyboard.press('Escape')
        await drawerClosed(page)
      }
      await openMenu()
      await pickLanguage(shellEnglish.themeAndLanguage.languages.hr)
      await waitForTitle(page, settingsCroatian.menu)
      // The address still pins the dark theme for this visit, which wins over the Light kept on the device.
      await expect(shown(), (screen) => screen.lang === 'hr' && screen.dark, 'picking Hrvatski did not load the app again in Croatian')
      await inspect(page, `${width}px settings in Croatian`)
      await shoot('settings-language-croatian')
      // Books file names its file's dates, which Croatian writes its own way.
      await page.evaluate(() => {
        window.location.hash = '#/company/settings?tab=books'
      })
      await page.waitForSelector('[data-testid="data-source-card"]')
      await expect(shown(), (screen) => /\d{1,2}\.\s\d{1,2}\.\s\d{4}\./.test(screen.text), "Croatian does not write the file's dates its own way")
      await openMenu()
      await (await menuRow(shellCroatian.themeAndLanguage.themes.light)).asElement().tap()
      await page.waitForFunction(() => !document.querySelector('[role="menu"]'), { timeout: 5_000 })
      await expect(shown(), (screen) => !screen.dark, 'picking Svijetla did not switch the theme')
      if (await page.$('[role="dialog"]')) {
        await page.keyboard.press('Escape')
        await drawerClosed(page)
      }
      await openMenu()
      await pickLanguage(shellCroatian.themeAndLanguage.languages.browser)
      await page.waitForSelector('[data-testid="data-source-card"]')
      await expect(shown(), (screen) => screen.lang === 'en', 'Browser language did not bring English back')
    } finally {
      // A step that stopped half way must not leave the later steps in Croatian or light.
      await page
        .evaluate(() => {
          localStorage.removeItem('kuna.language')
          localStorage.removeItem('kuna.theme')
        })
        .catch(() => {})
    }
  })

  return steps
}

/** The tab coming back from Google's sign-in: full, partial and refused grants, a silent trip refused, a sign-in asked for, and the finds and picks a tap resumes. */
export function googleReturnTouchSteps({ page, width, shoot, BASE }) {
  const { steps, step } = stepList()

  step('google-return', '#/company/transactions', async () => {
    const scopeOf = (...names) => encodeURIComponent(['openid', ...names.map((name) => `https://www.googleapis.com/auth/${name}`)].join(' '))
    const tokenOf = (scope, state = 'touch-check') => `access_token=fake-one-token&token_type=Bearer&expires_in=3599&scope=${scope}&state=${state}`
    const everyScope = scopeOf('drive.file', 'drive.appdata', 'gmail.readonly', 'gmail.compose')
    const tapAsk = { state: 'touch-check', scopes: ['drive.file', 'drive.appdata', 'gmail.readonly', 'gmail.compose'], resume: 'sync', route: '#/company/transactions', ask: 'tap' }
    const silentAsk = { state: 'touch-check', scopes: ['drive.file', 'drive.appdata'], resume: 'none', route: '#/company/transactions?tab=review', ask: 'silent' }
    /** Loads the app as Google sends the tab back, with what the tab remembered before it left, nothing kept from an earlier grant and invoice drafts off. */
    const comeBack = async (variant, pending, fragment) => {
      await openScreen(page, `${BASE}?theme=dark&fake=${variant}#/`, { waitUntil: 'networkidle0' })
      await page.evaluate((remembered) => {
        for (const key of ['kuna.google-granted', 'kuna.google-silent-refused', 'kuna.invoice-mail-draft']) localStorage.removeItem(key)
        localStorage.setItem('kuna.google-account', 'owner@example.com')
        localStorage.setItem('kuna.google-redirect', JSON.stringify(remembered))
      }, pending)
      await openScreen(page, `${BASE}?theme=dark&fake=${variant}&load=${Date.now()}#${fragment}`, { waitUntil: 'networkidle0' })
    }
    const fragmentGone = () => page.evaluate(() => !window.location.href.includes('access_token') && !window.location.href.includes('error='))
    const tokenKept = () => page.evaluate(() => JSON.stringify({ ...localStorage, ...sessionStorage }).includes('fake-one-token'))
    const granted = () => page.evaluate(() => JSON.parse(localStorage.getItem('kuna.google-granted') ?? 'null'))
    const deviceMark = () => page.evaluate(() => localStorage.getItem('kuna.google-silent-refused'))
    const noMessage = () => page.evaluate(() => document.querySelectorAll('li[data-slot="base"]').length === 0)
    const control = () =>
      page.evaluate(() => {
        const button = document.querySelector('header [data-testid="sync-button"]')
        return { label: button?.textContent?.trim() ?? '', name: button?.getAttribute('aria-label') ?? '' }
      })
    const controlShows = (kind, failure) =>
      page
        .waitForFunction((wanted) => document.querySelector('[data-testid="sync-status"]')?.dataset.control === wanted, { timeout: 12_000 }, kind)
        .catch(() => {
          throw new Error(failure)
        })
    const watchSync = await page.evaluateOnNewDocument(() => {
      new MutationObserver(() => {
        if (document.querySelector('[data-testid="sync-status"]')?.dataset.control === 'running') window.sawSyncing = true
      }).observe(document, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['data-control'] })
    })
    const syncStarted = (after) =>
      page
        .waitForFunction(() => window.sawSyncing === true, { timeout: 10_000 })
        .catch(() => {
          throw new Error(`the sync did not start by itself after ${after}`)
        })

    await openScreen(page, `${BASE}?theme=dark&fake=empty#/company/start?step=access`, { waitUntil: 'networkidle0' })
    await waitForTitle(page, 'Company')
    await waitForText(page, '[data-testid="redirect-sign-in-note"]', 'Google may ask about cookies first')

    // Allow access on a phone, every box ticked: one token for every scope, and the sync it resumes runs and ends ready, with no message.
    await comeBack('drive', tapAsk, tokenOf(everyScope))
    await waitForTitle(page, 'Transactions')
    await syncStarted('a full grant')
    await controlShows('ready', 'the sync after a full grant did not end ready')
    await expect(hashOf(page), (hash) => hash === '#/company/transactions', 'the return did not land on the route the tap left')
    await expect(fragmentGone(), (gone) => gone, 'the token stayed in the address')
    await expect(tokenKept(), (kept) => !kept, 'the token was kept in site storage, not in page memory only')
    await expect(granted(), (scopes) => JSON.stringify(scopes) === JSON.stringify(['drive.file', 'drive.appdata', 'gmail.readonly', 'gmail.compose']), 'the full grant was not noted')
    await expect(noMessage(), (none) => none, 'the full grant showed a message')
    await inspect(page, `${width}px full grant return`)
    await shoot('google-return-full-grant')

    // The same with the app's hidden folder and Gmail read unticked: the books sync, both are noted as not granted, and the control asks for Gmail read for the statement mail step.
    await comeBack('drive', tapAsk, tokenOf(scopeOf('drive.file', 'gmail.compose')))
    await waitForTitle(page, 'Transactions')
    await syncStarted('a partial grant')
    await controlShows('allow-access', 'a grant without Gmail read did not leave Allow access in the sync control')
    const partial = await control()
    if (!partial.name.includes('Statement mail needs your Gmail read access')) throw new Error(`after a partial grant a screen reader hears "${partial.name}"`)
    await expect(granted(), (scopes) => JSON.stringify(scopes) === JSON.stringify(['drive.file', 'gmail.compose']), 'the partial grant was not noted without the unticked scopes')
    await expect(noMessage(), (none) => none, 'the partial grant showed a message')
    await inspect(page, `${width}px partial grant return`)
    await shoot('google-return-partial-grant')
    await page.removeScriptToEvaluateOnNewDocument(watchSync.identifier)

    // A refused consent and an answer this tab never asked for leave Allow access, never a message.
    for (const [pending, fragment, what] of [
      [tapAsk, 'error=access_denied&state=touch-check', 'a refused consent'],
      [tapAsk, tokenOf(everyScope, 'forged'), 'a forged answer'],
    ]) {
      await comeBack('drive', pending, fragment)
      await waitForTitle(page, 'Transactions')
      await controlShows('allow-access', `${what} did not leave Allow access in the sync control`)
      await expect(fragmentGone(), (gone) => gone, `${what} stayed in the address`)
      await expect(noMessage(), (none) => none, `${what} showed a message`)
    }

    // The silent trip as the app opens, refused: the device is marked, so the next open stays, and the control asks for a tap.
    await comeBack('drive', silentAsk, 'error=interaction_required&state=touch-check')
    await waitForTitle(page, 'Transactions')
    await controlShows('allow-access', 'a refused silent trip did not leave Allow access in the sync control')
    await expect(noMessage(), (none) => none, 'the refused silent trip showed a message')
    await expect(deviceMark(), (mark) => mark === 'interaction_required', 'the refused silent trip did not mark the device')
    await page.reload({ waitUntil: 'networkidle0' })
    await controlShows('allow-access', 'the next open of a marked device did not wait for a tap')
    await inspect(page, `${width}px refused silent trip`)
    await shoot('google-return-silent-refused')
    await (await page.waitForSelector('header [data-testid="sync-button"]')).tap()
    await controlShows('ready', 'Allow access after a refused silent trip did not sync')
    await expect(deviceMark(), (mark) => mark === 'interaction_required', "a tap's token cleared a mark Google gave as needing a person")

    // Not signed in to Google: the control says so, and its tap signs in, syncs and lets the next open go silently again.
    await comeBack('drive', silentAsk, 'error=login_required&state=touch-check')
    await waitForTitle(page, 'Transactions')
    await controlShows('sign-in', 'Google asking for a sign-in did not show Sign in to Google')
    const signIn = await control()
    if (signIn.label !== 'Sign in to Google') throw new Error(`the sync control says "${signIn.label}", not Sign in to Google`)
    await inspect(page, `${width}px sign in to google`)
    await shoot('google-return-sign-in')
    await (await page.waitForSelector('header [data-testid="sync-button"]')).tap()
    await controlShows('ready', 'Sign in to Google did not sync')
    await expect(deviceMark(), (mark) => mark === null, 'the token after a sign-in left the device marked')

    // The empty fake Drive holds no file the app marked, and its Picker picks none, so the find the tap resumes leaves onboarding's find step.
    await comeBack('empty', { ...tapAsk, resume: 'find', app: 'company', route: '#/company/start?path=open&step=find' }, tokenOf(everyScope))
    await waitForTitle(page, 'Company')
    await expect(hashOf(page), (hash) => hash === '#/company/start?path=open&step=find', 'the find the tap resumed did not stay on the find step')
    await expect(fragmentGone(), (gone) => gone, 'the token stayed in the address after the find resumed')

    // The fake Picker the tap resumes picks the file in Books, which is the one on screen.
    await comeBack('drive', { ...tapAsk, resume: 'pick', app: 'company', route: '#/company' }, tokenOf(everyScope))
    await waitForTitle(page, 'Overview')
    await waitForText(page, 'li[data-slot="base"]', 'Your books are already open')

    // Onboarding's access step resumes nothing: the route brings the person back to it, and it says what Google allowed, with no message.
    await comeBack('empty', { ...tapAsk, scopes: ['drive.file'], resume: 'none', route: '#/company/start?step=access' }, tokenOf(scopeOf('drive.file')))
    await waitForTitle(page, 'Company')
    await expect(hashOf(page), (hash) => hash === '#/company/start?step=access', 'the return did not land on the step the tap left')
    await page
      .waitForFunction(() => [...document.querySelectorAll('[data-testid="access-status"]')].map((badge) => badge.textContent?.trim()).join(',') === 'Allowed', { timeout: 10_000 })
      .catch(() => {
        throw new Error('the access step does not say Google allowed the books file')
      })
    await expect(noMessage(), (none) => none, 'the return to the access step showed a message')
    await inspect(page, `${width}px access step after Google`)
    await shoot('google-return-onboarding')
  })

  step('google-return-loans', '#/loans', async () => {
    // A find the Loans first run left the page for comes back to the Loans app alone: it opens the file another device made, found by its mark, and ends on the Loans Overview.
    // The tap asked for every scope the company books need beside the Loans file's, as a tap does.
    const scopes = ['drive.file', 'drive.appdata', 'gmail.readonly', 'gmail.compose']
    const scope = encodeURIComponent(['openid', ...scopes.map((name) => `https://www.googleapis.com/auth/${name}`)].join(' '))
    const pending = { state: 'touch-check', scopes, resume: 'find', app: 'loans', route: '#/loans/start?step=find', ask: 'tap' }
    await openScreen(page, `${BASE}?theme=dark&loans=other-device#/`, { waitUntil: 'networkidle0' })
    await page.evaluate((remembered) => {
      localStorage.removeItem('kuna.google-silent-refused')
      localStorage.setItem('kuna.google-redirect', JSON.stringify(remembered))
    }, pending)
    await openScreen(page, `${BASE}?theme=dark&loans=other-device&load=${Date.now()}#access_token=fake-one-token&token_type=Bearer&expires_in=3599&scope=${scope}&state=touch-check`, {
      waitUntil: 'networkidle0',
    })
    await waitForText(page, 'li[data-slot="base"]', 'Opened kuna-loans.json')
    await page
      .waitForFunction(() => window.location.hash === '#/loans' && document.querySelector('[data-testid="loans-empty"]') !== null, { timeout: 10_000 })
      .catch(() => {
        throw new Error('the find the tap resumed did not end on the Loans Overview')
      })
    await expect(
      page.evaluate(() => [...document.querySelectorAll('li[data-slot="base"] [data-slot="title"]')].map((title) => title.textContent?.trim())),
      (titles) => titles.length === 1,
      'the company books acted on the Loans find too',
    )
    await expect(
      page.evaluate(() => !window.location.href.includes('access_token')),
      (gone) => gone,
      'the token stayed in the address after the Loans find resumed',
    )
    await inspect(page, `${width}px resumed Loans find`)
    await shoot('google-return-loans-find')
  })

  return steps
}

/** A fresh device's home with the welcome, Company set up in this browser and the filled template opened and kept there. */
export function openFileTouchSteps({ page, width, shoot, BASE, TEMPLATE_FILE }) {
  const { steps, step } = stepList()

  step('open-file-browser', '#/company/start', async () => {
    await openScreen(page, `${BASE}?theme=dark&fake=empty#/`, { waitUntil: 'networkidle0' })
    await waitForTitle(page, 'Welcome to Kuna')
    await expect(
      page.evaluate(() => document.querySelector('[data-testid="kuna-welcome"]') !== null && document.querySelector('[data-testid="home-card"]') === null),
      (welcomed) => welcomed,
      'a fresh device does not open the home with the welcome in place of the cards',
    )
    await expect(
      page.evaluate(() => document.querySelector('[data-testid="sync-status"]') === null),
      (none) => none,
      'the top bar of a fresh home shows a sync control',
    )
    await inspect(page, `${width}px home on a fresh device`)
    await shoot('home-set-up')
    await (await waitForText(page, '[data-testid="kuna-welcome-apps"] label', 'Company')).tap()
    await (await waitForText(page, '[data-testid="kuna-welcome-home"] label', 'Only this browser')).tap()
    await (await page.waitForSelector('[data-testid="kuna-welcome-continue"]:not([disabled])')).tap()
    await (await page.waitForSelector('[data-testid="home-card"][data-app="company"]')).tap()
    await waitForTitle(page, 'Company')
    await inspect(page, `${width}px welcome`)
    await openScreen(page, `${BASE}?theme=dark&fake=empty#/company/start?path=bring&home=browser&step=file`, { waitUntil: 'networkidle0' })
    const input = await page.waitForSelector('input[data-testid="onboarding-file"]')
    await input.uploadFile(TEMPLATE_FILE)
    await page.waitForSelector('[data-testid="import-summary"] dl')
    await delay(400)
    await inspect(page, `${width}px import summary`)
    await shoot('import-summary')
    await (await waitForText(page, '[data-testid="onboarding-step"] button', 'Keep in this browser')).tap()
    await waitForText(page, '[data-testid="onboarding-step"] button', 'Continue')
    await (await waitForText(page, '[data-testid="onboarding-step"] button', 'Continue')).tap()
    await waitForTitle(page, 'Overview')
    await waitForText(page, 'header [data-testid="local-status"] button', 'Export')
  })

  return steps
}

async function openDrawer(page) {
  await page.tap('[data-testid="open-navigation"]')
  await page.waitForSelector('[role="dialog"] [data-testid="nav-kuna-settings"]', { visible: true })
  // The drawer slides in. A tap or a screenshot should meet it in place.
  await delay(300)
}

function drawerClosed(page) {
  return page.waitForFunction(() => !document.querySelector('[role="dialog"]'), { timeout: 5_000 })
}
