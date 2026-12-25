/**
 * What the visual check reads off a screen once it has settled: its size, text, icons and charts, and the layout faults it
 * lists by rule. Every key of the report is judged by a step of the visual check.
 */
import { cardHeaderGapsOn } from './cardHeaderGaps.mjs'
import { cardWidthsOn } from './cardWidths.mjs'
import { disabledFadesOn } from './disabledFades.mjs'

/** A card is a raised surface. One nested inside another card is part of that card. */
const CARD_SELECTOR = '.rounded-card'

/** The report of the page as it is now. */
export async function readPage(page) {
  return { ...(await page.evaluate(screenReportOnScreen, CARD_SELECTOR)), ...(await cardWidthsOn(page)), ...(await disabledFadesOn(page)), ...(await cardHeaderGapsOn(page)) }
}

/** Runs in the page through `page.evaluate`, so it names nothing outside itself. */
export function screenReportOnScreen(cardSelector) {
  const doc = document.documentElement
  const name = (element) => `${element.tagName.toLowerCase()}.${element.className?.toString().split(' ')[0] ?? ''}`
  const overflowing = [...document.querySelectorAll('*')].filter((element) => element.getBoundingClientRect().right > doc.clientWidth + 1).map(name)
  return {
    scrollWidth: doc.scrollWidth,
    clientWidth: doc.clientWidth,
    contentRoom: Math.round(document.querySelector('main > div')?.getBoundingClientRect().width ?? 0),
    overflowing: [...new Set(overflowing)].slice(0, 6),
    title: document.querySelector('[data-testid="screen-title"]')?.textContent?.trim() ?? null,
    chartHeights: [...document.querySelectorAll('.chart-body canvas')]
      .filter((canvas) => canvas.closest('.chart-body').getClientRects().length > 0)
      .map((canvas) => canvas.getBoundingClientRect().height),
    donutHeights: [...document.querySelectorAll('[data-testid="donut-card"] canvas')].map((canvas) => canvas.getBoundingClientRect().height),
    iconCount: document.querySelectorAll('svg.iconify').length,
    unrenderedIcons: [...document.querySelectorAll('.iconify')].filter((icon) => icon.tagName.toLowerCase() !== 'svg').length,
    themeClass: doc.classList.contains('light') ? 'light' : doc.classList.contains('dark') ? 'dark' : 'none',
    text: document.body.innerText,
    raggedRows: raggedCardRows(cardSelector),
    cardOverflow: overflowingCards(cardSelector),
    unevenFieldRows: unevenFieldRows(),
    dashboardGrids: dashboardGrids(),
    emptyGridRows: emptyGridRows(),
    containerSteps: containerSteps(),
    handBuiltGrids: handBuiltGrids(cardSelector),
    crowdedDonuts: crowdedDonuts(cardSelector),
    offsetTables: offsetTables(),
    phoneHeaderActions: phoneHeaderActions(),
    pageActionsOffTitle: pageActionsOffTitle(),
    legendsOverEmpty: legendsOverEmpty(),
    drillLinksOffColour: drillLinksOffColour(),
    inlineTargetsBesideText: inlineTargetsBesideText(),
    misplacedRowArrows: misplacedRowArrows(),
    stepsWithoutLine: stepsWithoutLine(),
    recordRowsMissed: recordRowsMissed(),
    rowsWithSecondLinks: rowsWithSecondLinks(),
    rowsLitPastLink: rowsLitPastLink(),
    narrowRowDetails: narrowRowDetails(),
    raggedRowAmounts: raggedRowAmounts(),
    raggedRowDetails: raggedRowDetails(),
    farRowFigures: farRowFigures(),
    emptyDialogBodies: emptyDialogBodies(),
    dialogsUnderToasts: dialogsUnderToasts(),
    dialogTextUnderClose: dialogTextUnderClose(),
    dialogsHeldBesideToasts: dialogsHeldBesideToasts(),
  }

  function dialogTitleOf(dialog) {
    return (dialog.querySelector('[data-slot="title"]')?.textContent ?? '').trim().slice(0, 48)
  }

  function meets(one, other) {
    return Math.min(one.right, other.right) - Math.max(one.left, other.left) > 0.5 && Math.min(one.bottom, other.bottom) - Math.max(one.top, other.top) > 0.5
  }

  /** An open dialog's title or description whose box reaches under its close button, where a long line ends behind the X. */
  function dialogTextUnderClose() {
    const found = []
    for (const dialog of document.querySelectorAll('[role="dialog"]:not([data-state="closed"])')) {
      const close = dialog.querySelector(':scope [data-slot="header"] > button[data-slot="close"]')
      if (close === null || close.getClientRects().length === 0) continue
      const button = close.getBoundingClientRect()
      for (const text of dialog.querySelectorAll(':scope [data-slot="header"] > [data-slot="wrapper"] > :is([data-slot="title"], [data-slot="description"])')) {
        if (meets(text.getBoundingClientRect(), button)) found.push(`the ${text.dataset.slot} of the dialog "${dialogTitleOf(dialog)}" reaches under its close button`)
      }
    }
    return found
  }

  /** An open dialog's body that shows nothing, which leaves an empty band between its title and its buttons. */
  function emptyDialogBodies() {
    const found = []
    for (const body of document.querySelectorAll('[role="dialog"] [data-slot="body"]')) {
      if (body.getClientRects().length === 0) continue
      const shows = [...body.querySelectorAll('*')].some((element) => element.getClientRects().length > 0 && element.getBoundingClientRect().height > 0)
      if (!shows && body.textContent.trim() === '') found.push(`the dialog "${dialogTitleOf(body.closest('[role="dialog"]'))}" shows an empty body between its title and its buttons`)
    }
    return found
  }

  /** A control of an open dialog, where the dialog shows it, that a toast covers, so a tap on it reaches the toast. */
  function dialogsUnderToasts() {
    const toasts = [...document.querySelectorAll('li[data-slot="base"]')].map((toast) => toast.getBoundingClientRect()).filter((box) => box.height > 1)
    if (toasts.length === 0) return []
    const found = []
    /** The part of the control that shows, cut to every box around it inside the dialog that clips, such as a body scrolled past it. */
    const shownPart = (control, dialog) => {
      const { left, top, right, bottom } = control.getBoundingClientRect()
      const shown = { left, top, right, bottom }
      for (let around = control.parentElement; around !== null; around = around === dialog ? null : around.parentElement) {
        if (around !== dialog && getComputedStyle(around).overflowY === 'visible') continue
        const clip = around.getBoundingClientRect()
        shown.left = Math.max(shown.left, clip.left)
        shown.top = Math.max(shown.top, clip.top)
        shown.right = Math.min(shown.right, clip.right)
        shown.bottom = Math.min(shown.bottom, clip.bottom)
      }
      return shown
    }
    // A dialog fading out after its Save stays a moment, under the toast that Save showed.
    for (const dialog of document.querySelectorAll('[role="dialog"]:not([data-state="closed"])')) {
      for (const control of dialog.querySelectorAll('a[href], button, input:not([type="hidden"]), select, textarea, [role="combobox"]')) {
        const shown = shownPart(control, dialog)
        if (shown.right - shown.left <= 1 || shown.bottom - shown.top <= 1 || !toasts.some((toast) => meets(shown, toast))) continue
        const name = (control.getAttribute('aria-label') || control.labels?.[0]?.textContent || control.textContent || control.getAttribute('placeholder') || '')
          .trim()
          .replace(/\s+/g, ' ')
          .slice(0, 32)
        found.push(`a toast covers "${name}" in the dialog "${dialogTitleOf(dialog)}"`)
      }
    }
    return found
  }

  /** A centred dialog held shorter than the window allows while no toast sits under it sideways, so its body scrolls for nothing. */
  function dialogsHeldBesideToasts() {
    if (innerWidth < 640) return []
    const toasts = [...document.querySelectorAll('li[data-slot="base"]')].map((toast) => toast.getBoundingClientRect()).filter((box) => box.height > 1)
    const found = []
    for (const dialog of document.querySelectorAll('[role="dialog"][data-slot="content"]:not([data-state="closed"])')) {
      const box = dialog.getBoundingClientRect()
      const maxHeight = parseFloat(getComputedStyle(dialog).maxHeight)
      const beside = toasts.every((toast) => Math.min(box.right, toast.right) - Math.max(box.left, toast.left) <= 0.5)
      if (beside && maxHeight < innerHeight - 64 - 1) found.push(`the dialog "${dialogTitleOf(dialog)}" keeps ${Math.round(innerHeight - 64 - maxHeight)} px for a toast beside it`)
    }
    return found
  }

  function titleOf(card) {
    return (card.querySelector(':scope > header :is(h1, h2, h3)')?.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 48)
  }

  /**
   * Tables straight in a titled card's body whose first cell that shows, in the head and in the body's first row, does
   * not start its text where the card's title starts, as when a column hidden on a phone takes the inset with it.
   */
  function offsetTables() {
    const found = []
    for (const table of document.querySelectorAll('.data-table')) {
      const frame = table.parentElement
      const card = frame.parentElement?.parentElement
      if (!card?.matches('[data-app-card]') || table.getClientRects().length === 0 || frame.scrollLeft > 0) continue
      const title = card.querySelector(':scope > header :is(h1, h2, h3)')
      if (title === null) continue
      const titleStart = title.getBoundingClientRect().left
      for (const row of [table.tHead?.rows[0], table.tBodies[0]?.rows[0]]) {
        const cell = [...(row?.cells ?? [])].find((candidate) => getComputedStyle(candidate).display !== 'none')
        if (cell === undefined) continue
        const style = getComputedStyle(cell)
        const textStart = cell.getBoundingClientRect().left + parseFloat(style.borderLeftWidth) + parseFloat(style.paddingLeft)
        if (Math.abs(textStart - titleStart) > 1.5) {
          found.push(`"${titleOf(card)}" starts its first cell "${cell.textContent.trim().slice(0, 24)}" ${Math.round(textStart - titleStart)} px from its title`)
          break
        }
      }
    }
    return found
  }

  /** Below 640 px a card's header actions sit on a row of their own under its title, starting where the title does, and a search field there ends where the title's row does. */
  function phoneHeaderActions() {
    if (window.innerWidth >= 640) return []
    const found = []
    for (const actions of document.querySelectorAll('[data-testid="card-actions"]')) {
      const titleBlock = actions.previousElementSibling
      if (titleBlock === null || actions.getClientRects().length === 0) continue
      const placed = actions.getBoundingClientRect()
      const title = titleBlock.getBoundingClientRect()
      const card = titleOf(actions.closest('[data-app-card]'))
      if (placed.top < title.bottom - 1 || Math.abs(placed.left - title.left) > 1) found.push(`"${card}" keeps its header actions beside its title on a phone`)
      for (const search of actions.querySelectorAll('input[enterkeyhint="search"]')) {
        const field = search.closest('[data-slot="root"]').getBoundingClientRect()
        if (Math.abs(field.right - title.right) > 1) found.push(`"${card}" holds its search field ${Math.round(field.width)} px wide in a row ${Math.round(title.width)} px wide on a phone`)
      }
    }
    return found
  }

  /**
   * From 640 px a page header's actions beside its title centre their first control on the title's first line, whatever lies under the title.
   * Below that a control's 44 px tap height is taller than the line, so it starts level with the title's top instead.
   */
  function pageActionsOffTitle() {
    const phone = window.innerWidth < 640
    const found = []
    for (const actions of document.querySelectorAll('[data-testid="page-header-actions"]')) {
      const titleBlock = actions.previousElementSibling
      const title = titleBlock?.querySelector('h1')
      const control = [...actions.querySelectorAll('button, a, input')].find((candidate) => candidate.getClientRects().length > 0)
      if (title == null || control === undefined) continue
      if (actions.getBoundingClientRect().top >= titleBlock.getBoundingClientRect().bottom - 1) continue
      const placed = control.getBoundingClientRect()
      const titleTop = title.getBoundingClientRect().top
      const off = phone ? placed.top - titleTop : placed.top + placed.height / 2 - (titleTop + parseFloat(getComputedStyle(title).lineHeight) / 2)
      const where = phone ? "its title's top" : "its title's first line"
      if (Math.abs(off) > 1) found.push(`"${title.textContent.trim().slice(0, 48)}" holds its header actions ${Math.round(off)} px off ${where}`)
    }
    return found
  }

  /** A card that only says it is empty has nothing for a legend to explain, so a legend beside its empty state fails. */
  function legendsOverEmpty() {
    const shown = (element) => element.getClientRects().length > 0
    const found = []
    for (const card of document.querySelectorAll('[data-app-card]')) {
      const own = (selector) => [...card.querySelectorAll(selector)].filter((element) => element.closest('[data-app-card]') === card && shown(element))
      if (own('[data-chart-legend]').length > 0 && own('[data-empty-state]').length > 0) found.push(`"${titleOf(card)}" shows a legend over its empty state`)
    }
    return found
  }

  /** On a phone a link that ends a sentence moves to its own line, where it is a tap target, whatever other link rule it carries. */
  function inlineTargetsBesideText() {
    if (window.innerWidth >= 640) return []
    return [...document.querySelectorAll('.inline-target')]
      .filter((target) => target.getClientRects().length > 0 && getComputedStyle(target).display !== 'flex')
      .map((target) => `the link "${target.textContent.trim().slice(0, 32)}" stays beside its text on a phone`)
  }

  /** A DrillLink takes the colour of the text class its caller gives it, which a style of its own once overrode. */
  function drillLinksOffColour() {
    const found = []
    for (const link of document.querySelectorAll('a.drill-link')) {
      const colourClass = [...link.classList].find((name) => /^text-(?:highlighted|default|toned|muted|dimmed|primary|error|success|warning|info)$/.test(name))
      if (colourClass === undefined || link.getClientRects().length === 0) continue
      const probe = document.createElement('span')
      probe.className = colourClass
      link.parentElement.append(probe)
      const wanted = getComputedStyle(probe).color
      probe.remove()
      if (getComputedStyle(link).color !== wanted) found.push(`the link "${link.textContent.trim().slice(0, 32)}" ignores its ${colourClass}`)
    }
    return found
  }

  /**
   * A table row that opens its record takes a press anywhere on it: the centre of each of its cells with no control of
   * its own reaches the row and shows the pointer. A cell under a sticky or fixed bar is not measured.
   */
  function recordRowsMissed() {
    const found = []
    // An open menu or dialog takes presses away from the whole page, and a drag of the chat's edge shows its own cursor everywhere.
    if (getComputedStyle(document.body).pointerEvents === 'none' || document.documentElement.classList.contains('chat-resizing')) return found
    const recordRowControls =
      'a, button, input, select, textarea, label, summary, [contenteditable], [role="button"], [role="checkbox"], [role="combobox"], [role="link"], [role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"], [role="option"], [role="radio"], [role="slider"], [role="spinbutton"], [role="switch"], [role="tab"], [role="textbox"]'
    const pinned = (element) => {
      for (let at = element; at !== null; at = at.parentElement) if (['sticky', 'fixed'].includes(getComputedStyle(at).position)) return true
      return false
    }
    for (const row of document.querySelectorAll('tr[data-record-row]')) {
      if (row.getClientRects().length === 0) continue
      const name = (row.querySelector('th')?.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 32)
      if (getComputedStyle(row).cursor !== 'pointer') found.push(`the row "${name}" opens its record but shows no pointer`)
      for (const cell of row.querySelectorAll(':scope > td')) {
        const box = cell.getBoundingClientRect()
        if (box.width === 0 || cell.querySelector(recordRowControls) !== null) continue
        const x = box.left + box.width / 2
        const y = box.top + box.height / 2
        if (x < 0 || y < 0 || x > window.innerWidth || y > window.innerHeight) continue
        const hit = document.elementFromPoint(x, y)
        if (hit === null || row.contains(hit) || pinned(hit)) continue
        found.push(`a press on a cell of the row "${name}" lands on ${hit.tagName.toLowerCase()} outside the row`)
      }
    }
    return found
  }

  /**
   * A ListRow or a RecordRow has one target: every link in it that reads as a link goes where the row goes. A link drawn as a
   * button, such as an outlined Place, is one of the row's actions. A link to somewhere else, such as a count of rules,
   * sits under the row and outside it, as on the Labels tab. A row that opens nothing, such as a part of a split bank row,
   * has no target of its own, so each link in it is the only thing a press there opens.
   */
  function rowsWithSecondLinks() {
    const found = []
    const rowSelector = '[data-list-row], [data-record-row]'
    const drawnAsButton = (link) => {
      const style = getComputedStyle(link)
      return style.boxShadow !== 'none' || Number.parseFloat(style.borderTopWidth) > 0 || !['transparent', 'rgba(0, 0, 0, 0)'].includes(style.backgroundColor)
    }
    for (const row of document.querySelectorAll(rowSelector)) {
      if (row.getClientRects().length === 0 || row.matches('[data-opens-nothing]')) continue
      const links = [...(row.matches('a[href]') ? [row] : []), ...row.querySelectorAll('a[href]')].filter(
        (link) => link.closest(rowSelector) === row && link.getClientRects().length > 0 && (link === row || !drawnAsButton(link)),
      )
      const addresses = [...new Set(links.map((link) => link.href))]
      if (addresses.length < 2) continue
      const name = (row.querySelector('.list-row-title, th') ?? links[0]).textContent.trim().replace(/\s+/g, ' ').slice(0, 32)
      const second = links.find((link) => link.href === addresses[1])
      found.push(`the row "${name}" holds a second link, "${second.textContent.trim().slice(0, 32)}", which belongs under the row and outside it`)
    }
    return found
  }

  /**
   * A ListRow that lights up as a whole on hover while only its words are the link or the button opens from anywhere it lights,
   * so a press at the far end of its title's line, or where a hidden control keeps its room, such as a receipt camera with no key,
   * reaches that link or the row's control at the end. A row lights up as a whole when it answers the pointer with a background of
   * its own. The page scrolls each row to the middle of the window to press it and scrolls back after. A point still outside the
   * window, as in a box that scrolls on its own, or covered by anything outside the row, such as a sticky heading, is not pressed.
   */
  function rowsLitPastLink() {
    const found = []
    const pointsOf = (row, title) => {
      const range = document.createRange()
      range.selectNodeContents(title)
      const line = range.getClientRects()[0]
      if (line === undefined) return []
      const hidden = [...row.querySelectorAll('*')]
        .filter((element) => getComputedStyle(element).visibility === 'hidden' && element.getClientRects().length > 0)
        .map((element) => element.getBoundingClientRect())
        .filter((box) => box.width > 0 && box.height > 0)
      return [[row.getBoundingClientRect().right - 2, line.top + line.height / 2], ...hidden.map((box) => [box.left + box.width / 2, box.top + box.height / 2])]
    }
    const opensThere = (row, x, y) => {
      if (x < 0 || y < 0 || x > window.innerWidth || y > window.innerHeight) return true
      const hit = document.elementFromPoint(x, y)
      if (hit === null || !row.contains(hit)) return true
      const target = hit.closest('a[href], button')
      return target !== null && row.contains(target)
    }
    const scrolledFrom = { left: window.scrollX, top: window.scrollY }
    for (const row of document.querySelectorAll('[data-list-row]')) {
      if (row.getClientRects().length === 0 || row.matches('[data-opens-nothing], a, button')) continue
      if (!getComputedStyle(row).transitionProperty.split(', ').includes('background-color')) continue
      const title = row.querySelector('.list-row-title')
      if (title === null) continue
      const box = row.getBoundingClientRect()
      if (box.top < 0 || box.bottom > window.innerHeight) window.scrollBy({ top: box.top + box.height / 2 - window.innerHeight / 2, behavior: 'instant' })
      if (pointsOf(row, title).every(([x, y]) => opensThere(row, x, y))) continue
      found.push(`a press at the end of the row "${title.textContent.trim().replace(/\s+/g, ' ').slice(0, 32)}", or on a hidden control there, opens nothing, though the whole row lights up`)
    }
    window.scrollTo({ ...scrolledFrom, behavior: 'instant' })
    return found
  }

  /**
   * On a phone the lines under a ListRow's words take most of the row, so a rule's conditions do not wrap into a column of a word or
   * two beside the row's arrow and its move buttons. A lead and the arrow's column still fit within the share allowed. A row being
   * picked keeps its lines beside its box, and a row with an amount keeps them under its amount, so figures in them, such as an
   * entry's parts, end where the amount does. Both are passed over.
   */
  function narrowRowDetails() {
    if (window.innerWidth >= 640) return []
    const found = []
    for (const row of document.querySelectorAll('[data-list-row]')) {
      if (row.getClientRects().length === 0 || row.querySelector('[data-testid="list-row-pick"], .list-row-amount') !== null) continue
      const rowWidth = row.getBoundingClientRect().width
      for (const details of row.querySelectorAll('.list-row-details')) {
        if (details.closest('[data-list-row]') !== row || details.getClientRects().length === 0) continue
        const width = details.getBoundingClientRect().width
        if (width >= rowWidth * 0.7) continue
        const title = row.querySelector('.list-row-title')?.textContent.trim().replace(/\s+/g, ' ').slice(0, 32) ?? ''
        found.push(`the lines under the row "${title}" take ${Math.round(width)} px of its ${Math.round(rowWidth)} px on a phone, where they belong on a line of their own across the row`)
      }
    }
    return found
  }

  /** In a row-list where a row opens a page, the figures under each row end at one edge, whether or not the row opens a page, as on the Salaries People tab on a phone. */
  function raggedRowDetails() {
    const found = []
    for (const list of document.querySelectorAll('.row-list')) {
      if (list.querySelector('[data-row-arrow]') === null) continue
      const rows = [...list.querySelectorAll('.list-row-details')]
        .filter((details) => details.getClientRects().length > 0)
        .map((details) => ({ title: details.closest('[data-list-row]')?.querySelector('.list-row-title')?.textContent.trim().slice(0, 32) ?? '', end: details.getBoundingClientRect().right }))
      const edge = rows[0]?.end
      for (const other of rows.filter((row) => Math.abs(row.end - edge) > 1))
        found.push(`the figures under the row "${other.title}" end ${Math.round(other.end - edge)} px from the other rows of its list`)
    }
    return found
  }

  /** A ListRow that opens a page has its arrow on its title's first line, whatever the number of lines under it. */
  function misplacedRowArrows() {
    const found = []
    for (const arrow of document.querySelectorAll('[data-row-arrow]')) {
      const title = arrow.parentElement.querySelector('.list-row-title')
      if (title === null || arrow.getClientRects().length === 0) continue
      const range = document.createRange()
      range.selectNodeContents(title)
      const firstLine = range.getClientRects()[0]
      if (firstLine === undefined) continue
      const placed = arrow.getBoundingClientRect()
      const apart = placed.top + placed.height / 2 - (firstLine.top + firstLine.height / 2)
      if (Math.abs(apart) > 2) found.push(`the arrow of the row "${title.textContent.trim().slice(0, 32)}" sits ${Math.round(apart)} px off its title's first line`)
    }
    return found
  }

  /**
   * Every step of a sync's step list shows its icon and its line, and no link or button under a step wears the weight and ink of
   * the step's name, which would read as another step with neither.
   */
  function stepsWithoutLine() {
    const found = []
    for (const row of document.querySelectorAll('[data-testid="sync-steps"] [data-step]')) {
      if (row.getClientRects().length === 0) continue
      const label = row.querySelector(':scope p > span')
      const name = label?.textContent.trim() ?? ''
      const icon = row.querySelector(':scope > svg')
      const line = (row.querySelector(':scope p')?.textContent ?? '').replace(name, '').replace(':', '').trim()
      if (label === null || icon === null || icon.getClientRects().length === 0 || line === '') found.push(`the step "${name}" shows without its icon or its line`)
      if (label === null) continue
      const look = (element) => `${getComputedStyle(element).fontWeight} ${getComputedStyle(element).color}`
      for (const control of row.querySelectorAll('a, button')) {
        if (look(control) === look(label)) found.push(`"${control.textContent.trim().slice(0, 32)}" under the step "${name}" reads as a step, with no icon and no line`)
      }
    }
    return found
  }

  /**
   * Rows whose amount starts more than 40rem from where their title starts, so the eye loses the line between the name and the figure.
   * A row of a table under a column heading, as a newest-rows card shows once it spans a wide row, reads down its columns and is not measured.
   */
  function farRowFigures() {
    const most = 40 * parseFloat(getComputedStyle(document.documentElement).fontSize)
    const found = []
    const rows = [...document.querySelectorAll('.list-row-lines')].map((lines) => [lines.querySelector('.list-row-title'), lines.querySelector(':scope > .list-row-amount > :first-child')])
    for (const [title, amount] of rows) {
      if (title === null || amount === null || amount.getClientRects().length === 0) continue
      const apart = amount.getBoundingClientRect().left - title.getBoundingClientRect().left
      if (apart > most) found.push(`the amount of the row "${title.textContent.trim().slice(0, 32)}" starts ${Math.round(apart)} px from its title`)
    }
    return found
  }

  /**
   * A list where some ListRows open a page and others do not sits in a `row-list`, and a `row-list` with a row that opens a
   * page ends every amount, and every figure it marks `row-list-edge`, at one edge.
   */
  function raggedRowAmounts() {
    const found = []
    const shown = (element) => element !== null && element !== undefined && element.getClientRects().length > 0
    const opens = (lines) => lines.closest('a')?.querySelector(':scope > [data-row-arrow]') != null
    const titleOf = (lines) => lines.querySelector('.list-row-title')?.textContent.trim().slice(0, 32) ?? ''
    for (const list of document.querySelectorAll('ul')) {
      const rows = [...list.children].flatMap((item) => {
        const lines = item.querySelector('.list-row-lines')
        return lines === null || lines.closest('ul') !== list || !shown(lines) ? [] : [lines]
      })
      if (rows.some(opens) && !rows.every(opens) && list.closest('.row-list') === null)
        found.push(`the list with the row "${titleOf(rows[0])}" mixes rows that open a page with rows that do not outside a row-list`)
    }
    for (const list of document.querySelectorAll('.row-list')) {
      const rows = [...list.querySelectorAll('.list-row-lines')].flatMap((lines) => {
        const amount = lines.querySelector(':scope > .list-row-amount > :first-child')
        return shown(amount) ? [{ what: `the amount of the row "${titleOf(lines)}"`, opens: opens(lines), end: amount.getBoundingClientRect().right }] : []
      })
      const edge = rows.find((row) => row.opens)?.end
      if (edge === undefined) continue
      const figures = [...list.querySelectorAll('.row-list-edge')]
        .filter(shown)
        .map((figure) => ({ what: `the figure "${figure.textContent.trim().replace(/\s+/g, ' ').slice(0, 32)}"`, end: figure.getBoundingClientRect().right }))
      for (const other of [...rows, ...figures].filter((candidate) => Math.abs(candidate.end - edge) > 1))
        found.push(`${other.what} ends ${Math.round(other.end - edge)} px from the other amounts of its list`)
    }
    return found
  }

  /**
   * Donuts whose middle reaches past the hole: a corner of a line of the total or its label sits
   * farther from the ring's centre than the hole's radius less 2 px. The hole's radius is how far
   * the ring's canvas stays clear from its centre, read in 32 directions, so a ring that has not
   * drawn has no hole to check.
   */
  function crowdedDonuts(selector) {
    const found = []
    for (const ring of document.querySelectorAll('.donut-ring')) {
      const canvas = ring.querySelector('canvas')
      const middle = ring.querySelector('.ring-middle')
      if (canvas === null || middle === null || canvas.width === 0 || ring.getClientRects().length === 0) continue
      const box = canvas.getBoundingClientRect()
      const scale = canvas.width / box.width
      const pixels = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data
      const painted = (x, y) => pixels[(Math.round(y * scale) * canvas.width + Math.round(x * scale)) * 4 + 3] > 128
      let hole = Infinity
      for (let step = 0; step < 32; step++) {
        const angle = (step / 32) * 2 * Math.PI
        for (let radius = 0; radius < box.width / 2; radius += 0.5) {
          if (painted(box.width / 2 + Math.cos(angle) * radius, box.height / 2 + Math.sin(angle) * radius)) {
            hole = Math.min(hole, radius)
            break
          }
        }
      }
      if (hole === Infinity) continue
      const centreX = box.left + box.width / 2
      const centreY = box.top + box.height / 2
      const walker = document.createTreeWalker(middle, NodeFilter.SHOW_TEXT)
      for (let text = walker.nextNode(); text !== null; text = walker.nextNode()) {
        const range = document.createRange()
        range.selectNodeContents(text)
        for (const line of range.getClientRects()) {
          const reach = Math.max(...[line.left, line.right].flatMap((x) => [line.top, line.bottom].map((y) => Math.hypot(x - centreX, y - centreY))))
          if (reach > hole - 2) {
            const title = (ring.closest(selector)?.querySelector('h2, h3')?.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 48)
            found.push(`"${text.textContent.trim()}" in the middle of "${title}" reaches ${reach.toFixed(1)} px from the centre, past the ring's ${hole.toFixed(1)} px hole`)
          }
        }
      }
    }
    return found
  }

  /**
   * Pairs of side-by-side fields in one form, dialog or card whose tops line up but whose controls
   * start more than 1 px apart, as when a label that wraps pushes its input below its neighbour's.
   * A field without an input, a select or a text area, such as a radio group or a switch, has no
   * control to line up.
   */
  function unevenFieldRows() {
    const control =
      'input:not([type="hidden"], [type="checkbox"], [type="radio"], [type="file"], [aria-hidden="true"]), select, textarea, [role="combobox"], [data-slot="base"]:has(> [data-slot="segment"])'
    const fields = [...document.querySelectorAll('[data-slot="root"]:has(> [data-slot="wrapper"])')].flatMap((field) => {
      const input = [...field.querySelectorAll(control)].find((element) => element.getClientRects().length > 0)
      if (input === undefined) return []
      // An input inside a Nuxt UI input box starts where its box does, past the box's icon or tags.
      const box = input.parentElement.closest('[data-slot="root"]')
      const measured = box !== field && field.contains(box) ? box : input
      return [{ field, frame: field.closest('form, [role="dialog"], .rounded-card'), box: field.getBoundingClientRect(), control: measured.getBoundingClientRect().top }]
    })
    const label = ({ field }) => (field.querySelector('[data-slot="label"]')?.textContent ?? '').trim().slice(0, 32)
    const uneven = []
    for (const [index, left] of fields.entries()) {
      for (const right of fields.slice(index + 1)) {
        const sideBySide = left.box.right <= right.box.left + 1 || right.box.right <= left.box.left + 1
        if (left.frame !== right.frame || !sideBySide || Math.abs(left.box.top - right.box.top) > 1) continue
        const gap = Math.abs(left.control - right.control)
        if (gap > 1) uneven.push(`"${label(left)}" and "${label(right)}" have their inputs ${Math.round(gap)} px apart`)
      }
    }
    return uneven
  }

  /**
   * Each dashboard grid laid out as a grid, in page order, with how many of its parts sit in each
   * of its rows and the width of the container its steps answer to. Below @8xl a pair is not a grid, its parts stacking in the screen's column.
   */
  function dashboardGrids() {
    const roomOf = (grid) => {
      for (let box = grid.parentElement; box !== null; box = box.parentElement) {
        const style = getComputedStyle(box)
        if (style.containerType !== 'normal') return Math.round(box.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight))
      }
      return window.innerWidth
    }
    const grids = []
    for (const grid of document.querySelectorAll('[data-layout]')) {
      if (!['grid', 'flex'].includes(getComputedStyle(grid).display)) continue
      const rows = new Map()
      for (const part of [...grid.children].filter((child) => child.getClientRects().length > 0)) {
        const top = Math.round(part.getBoundingClientRect().top)
        const row = [...rows.keys()].find((start) => Math.abs(start - top) <= 1) ?? top
        rows.set(row, (rows.get(row) ?? 0) + 1)
      }
      const name = (grid.dataset.testid ?? grid.querySelector('h2, h3, p')?.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 32)
      grids.push({ name, layout: grid.dataset.layout, room: roomOf(grid), rows: [...rows.entries()].sort(([first], [second]) => first - second).map(([, count]) => count) })
    }
    return grids
  }

  /**
   * Rows of a dashboard grid whose parts leave more of the row empty than a sliver of 16 px, as a lone card in half a row
   * does. A row's parts share it, so a card with no partner spans the row.
   */
  function emptyGridRows() {
    const sliver = 16
    const found = []
    for (const grid of document.querySelectorAll('[data-layout]')) {
      const style = getComputedStyle(grid)
      if (!['grid', 'flex'].includes(style.display)) continue
      const gap = parseFloat(style.columnGap) || 0
      const rows = new Map()
      for (const part of [...grid.children].filter((child) => child.getClientRects().length > 0)) {
        const placed = part.getBoundingClientRect()
        const top = Math.round(placed.top)
        const row = [...rows.keys()].find((start) => Math.abs(start - top) <= 1) ?? top
        rows.set(row, [...(rows.get(row) ?? []), placed.width])
      }
      const name = (grid.dataset.testid ?? grid.querySelector('h2, h3, p')?.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 32)
      for (const widths of rows.values()) {
        const empty = grid.clientWidth - widths.reduce((sum, width) => sum + width, 0) - gap * (widths.length - 1)
        if (empty > sliver) found.push(`the ${grid.dataset.layout} grid "${name}" leaves ${Math.round(empty)} px of a row of ${widths.length} empty`)
      }
    }
    return found
  }

  /** The widths in px at which the page's container queries change something, read from its stylesheets. */
  function containerSteps() {
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize)
    const steps = new Set()
    const visit = (rules) => {
      for (const rule of rules) {
        if (rule instanceof CSSContainerRule) {
          for (const [, amount, unit] of rule.conditionText.matchAll(/(?:width\s*>=?|min-width:)\s*([\d.]+)(rem|px)/g)) steps.add(Math.round(Number(amount) * (unit === 'rem' ? rem : 1)))
        }
        if (rule.cssRules) visit(rule.cssRules)
      }
    }
    for (const sheet of document.styleSheets) visit(sheet.cssRules)
    return [...steps].sort((first, second) => first - second)
  }

  /**
   * Grids on the screen that set two of their cards side by side without being a DashboardGrid, so
   * they rearrange by breakpoints of their own. A grid inside a card is part of that card.
   */
  function handBuiltGrids(selector) {
    const found = []
    for (const grid of new Set([...document.querySelectorAll(`main ${selector}`)].map((card) => card.parentElement))) {
      if (grid.dataset.layout !== undefined || grid.closest(selector) !== null || getComputedStyle(grid).display !== 'grid') continue
      const tops = [...grid.children].filter((child) => child.matches(selector) && child.getClientRects().length > 0).map((card) => Math.round(card.getBoundingClientRect().top))
      if (!tops.some((top, index) => tops.slice(index + 1).some((other) => Math.abs(other - top) <= 1))) continue
      found.push((grid.dataset.testid ?? grid.querySelector('h2, h3, p')?.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 32))
    }
    return found
  }

  /**
   * Cards whose content is wider than the card: the card or a box in it that scrolls or clips
   * sideways, or a box that reaches past the card's edges. A line of text cut short with an
   * ellipsis is meant to clip, and a box inside one that scrolls is counted with it.
   */
  function overflowingCards(selector) {
    const clips = (style) => style.overflowX !== 'visible'
    const found = []
    for (const card of document.querySelectorAll(selector)) {
      if (card.parentElement?.closest(selector) || card.getClientRects().length === 0) continue
      const edge = card.getBoundingClientRect()
      let widest = null
      for (const element of [card, ...card.querySelectorAll('*')]) {
        if (element.getClientRects().length === 0) continue
        const style = getComputedStyle(element)
        if (style.position === 'fixed' || style.textOverflow === 'ellipsis') continue
        // An indeterminate progress bar slides its indicator past its own clipped track, so its scroll width changes by the frame.
        if (element.getAttribute('role') === 'progressbar') continue
        let content = 0
        // A one-line input scrolls a long value inside itself, which never widens its card.
        if (element instanceof HTMLElement && !(element instanceof HTMLInputElement) && element.clientWidth > 1 && clips(style) && element.scrollWidth > element.clientWidth + 1) {
          content = element.scrollWidth - element.clientWidth + edge.width
        } else if (element !== card) {
          const box = element.getBoundingClientRect()
          let inside = element.parentElement
          while (inside !== null && inside !== card && !clips(getComputedStyle(inside))) inside = inside.parentElement
          if (inside === card && box.width > 1 && (box.right > edge.right + 1 || box.left < edge.left - 1)) {
            content = Math.max(box.right, edge.right) - Math.min(box.left, edge.left)
          }
        }
        if (content > (widest?.content ?? 0)) widest = { content, element }
      }
      if (widest !== null) {
        found.push({
          card: card.dataset.card ?? card.dataset.testid ?? null,
          title: (card.querySelector('h2, h3')?.textContent ?? card.getAttribute('aria-label') ?? card.dataset.testid ?? '').trim().replace(/\s+/g, ' ').slice(0, 48),
          width: Math.round(edge.width),
          content: Math.round(widest.content),
          by: `${widest.element.tagName.toLowerCase()}${widest.element.classList.length ? `.${[...widest.element.classList].slice(0, 2).join('.')}` : ''}`,
        })
      }
    }
    return found
  }

  /**
   * Pairs of side-by-side cards whose tops line up but whose bottoms are more than 1 px apart. A card
   * with a sibling card stacked right under it, beside one without, heads a column of cards beside a
   * single long card, so its bottom is not meant to line up.
   */
  function raggedCardRows(selector) {
    const cards = [...document.querySelectorAll(selector)]
      .filter((card) => !card.parentElement?.closest(selector) && card.getClientRects().length > 0)
      .map((card) => ({ card, box: card.getBoundingClientRect() }))
    const label = (card) => (card.querySelector('h2, h3, p, dt, span')?.textContent ?? card.textContent ?? '').trim().slice(0, 32)
    const headsColumn = ({ card, box }) =>
      cards.some(
        (other) =>
          other.card.parentElement === card.parentElement &&
          Math.abs(other.box.left - box.left) <= 1 &&
          Math.abs(other.box.right - box.right) <= 1 &&
          other.box.top >= box.bottom - 1 &&
          other.box.top - box.bottom <= 32,
      )
    const ragged = []
    for (const [index, left] of cards.entries()) {
      for (const right of cards.slice(index + 1)) {
        const sideBySide = left.box.right <= right.box.left + 1 || right.box.right <= left.box.left + 1
        if (!sideBySide || Math.abs(left.box.top - right.box.top) > 1) continue
        if (headsColumn(left) !== headsColumn(right)) continue
        const gap = Math.abs(left.box.bottom - right.box.bottom)
        if (gap > 1) ragged.push(`"${label(left.card)}" and "${label(right.card)}" end ${Math.round(gap)} px apart`)
      }
    }
    return ragged
  }
}
