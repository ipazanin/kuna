/**
 * Finds the rows that stand for something and open nothing. `ListRow` and `RecordRow` mark a row with no page, no link and
 * nothing it opens in place `data-opens-nothing`, and every such row on a screen fails unless `ROWS_OPENING_NOTHING` names
 * it with why. The list only shrinks: a row that stands for a record opens its page, or its stand-in until the page lands.
 * A row inside another that opens, a row of a list being picked and the gallery's specimens are not looked at.
 */

/** The rows that may open nothing, each with why. An entry covers a marked row that matches its selector. */
export const ROWS_OPENING_NOTHING = [
  {
    selector: '[data-testid="question"]',
    reason: "A question about a row not in the books yet, such as an import's twin, a row on hold or a waiting receipt, has no page. A question about an entry passes its page.",
  },
  { selector: '[data-testid="spending-review-dropped-row"]', reason: 'A payment the bank dropped is out of the books, so no entry is left to open, as its card says.' },
  { selector: '[data-testid="spending-review-receipt"]', reason: 'A receipt waits for the bank to bring its payment, as its card says, and has no page of its own.' },
  { selector: '[data-testid="spending-dry-run-row"]', reason: 'A row of an import that is not written yet has no entry to open.' },
  { selector: '[data-testid="dry-run-row"]', reason: 'A row of a statement that is not imported yet has no bank row to open.' },
  { selector: '[data-testid="import-line"]', reason: 'A line of an Investments import that is not written yet has no record to open.' },
  { selector: '[data-testid="spending-import-holding"]', reason: "A holding a statement names is the file's line, not a record of Kuna's." },
  { selector: '[data-testid="spending-rule-offer"]', reason: 'A rule Kuna offers is not saved yet, so it has no record to open.' },
  { selector: '[data-testid="spending-category-rule"]', reason: "A Spending rule opens only in its dialog on Sorting's Rules tab, which the card's All rules link opens, so the row has no page yet." },
  { selector: '[data-testid="spending-recipe"]', reason: 'A recipe that comes with Kuna cannot be edited, so it opens nothing and only offers its Delete.' },
  { selector: '[data-testid="spending-bank-link"]', reason: 'A bank link is a setting with its own actions underneath, not a record with a page.' },
  { selector: '[data-testid="spending-bank-setup-values"] > *', reason: 'A value to copy into the bank is a field of the setup, not a record.' },
  { selector: '[data-testid="spending-event-choice"]', reason: 'A choice in the event picker picks, it does not open.' },
  { selector: '[data-testid="label-choice"]', reason: 'A choice in the label picker picks, it does not open.' },
  { selector: '[data-testid="spending-payees-rest"]', reason: 'The line of the other payees adds them up and stands for no one payee.' },
  {
    selector: '[data-testid="spending-category-month"], [data-testid="spending-label-month"], [data-testid="company-category-month"], [data-testid="company-label-month"]',
    reason: "A month on a category's or a label's page is a total, not a record.",
  },
  { selector: '[data-testid="spending-limit"]', reason: "A limit on its own category's page is already on the page it would open." },
  { selector: '[data-testid="spending-analysis-row"]', reason: 'The line of the rows that no group of the breakdown holds stands for no record.' },
  { selector: '[data-testid="company-transaction-part"]', reason: "A part of a bank row is shown on the row's own page and has no page of its own." },
  { selector: '[data-testid="trip-bank-row"]', reason: 'A trip payment not linked to a bank row yet has no bank row to open. A linked one opens its bank row.' },
  { selector: '[data-testid="shared-heading"]', reason: 'An owner advance shared with the owner has no page of its own yet, so its heading opens its share when it can.' },
  { selector: '[data-testid="fact-row"]', reason: 'A fact row being edited, or a new one not saved yet, has no page to open until it is saved.' },
  { selector: '[data-testid="holding-row"], [data-testid="holding-line"]', reason: 'Cash at a broker is a balance of an account, and Investments accounts have no page.' },
  { selector: '[data-person="total"]', reason: 'The total of the people table adds them up and stands for no one person.' },
]

/** Each row on the page now that opens nothing and that no entry of `ROWS_OPENING_NOTHING` names, as a sentence. */
export function rowsOpeningNothingOn(page) {
  return page.evaluate(
    rowsOpeningNothingOnScreen,
    ROWS_OPENING_NOTHING.map((entry) => entry.selector),
  )
}

/** Runs in the page. */
function rowsOpeningNothingOnScreen(allowedSelectors) {
  if (location.hash.startsWith('#/gallery')) return []
  const found = []
  for (const row of document.querySelectorAll('[data-opens-nothing]')) {
    if (row.getClientRects().length === 0) continue
    if (row.parentElement?.closest('a, button, [data-record-row]') != null) continue
    if (row.closest('ul, ol, tbody')?.querySelector('[role="checkbox"]') != null) continue
    if (allowedSelectors.some((selector) => row.matches(selector))) continue
    const title = (row.querySelector('.list-row-title, th, a') ?? row).textContent.trim().replace(/\s+/g, ' ').slice(0, 32)
    found.push(`the row "${title}" stands for something and opens nothing: give it its page, or name it in support/rowsOpeningNothing.mjs with why`)
  }
  return found
}
