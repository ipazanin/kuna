/**
 * Screens whose address names a record, which real-book shots reach by following the first link of a kind on a screen they
 * already know, since the record ids differ from book to book. A step's `from` is a fixed screen or an earlier step.
 */
export const RECORD_SCREENS = [
  { name: 'loans-bank-loan', from: 'loans', link: 'a[href*="#/loans/bank-loan?"]' },
  { name: 'loans-informal-loan', from: 'loans', link: 'a[href*="#/loans/informal-loan?"]' },
  { name: 'loans-movement', from: 'loans-informal-loan', link: '[data-testid="movement-line"]' },
  { name: 'loans-movement-edit', from: 'loans-movement', link: '[data-testid="movement-page-edit"]' },
]

/**
 * The record screens `wanted` names, each with the hash its link opened, and a sentence for each step no link led to.
 * `fixed` holds the screens with a fixed hash. `hashOn(hash, link)` opens the screen at the hash and gives what `linkedHashOnScreen`
 * finds there for the link, or null. A step a wanted screen is reached through is followed even when it is not wanted itself.
 */
export async function recordScreens(wanted, fixed, hashOn) {
  const needed = new Set()
  for (const step of [...RECORD_SCREENS].reverse()) {
    if (wanted.has(step.name) || needed.has(step.name)) needed.add(step.from).add(step.name)
  }
  const hashes = new Map(fixed.map((screen) => [screen.name, screen.hash]))
  const screens = []
  const unreached = []
  for (const step of RECORD_SCREENS.filter((candidate) => needed.has(candidate.name))) {
    const from = hashes.get(step.from)
    const hash = from === undefined ? null : await hashOn(from, step.link)
    if (hash === null) {
      unreached.push(`${step.name} is not shot, since ${step.from} ${from === undefined ? 'could not be reached' : `shows no ${step.link}`}.`)
      continue
    }
    hashes.set(step.name, hash)
    if (wanted.has(step.name)) screens.push({ name: step.name, hash })
  }
  return { screens, unreached }
}

/** Runs in the page through `page.evaluate`, so it names nothing outside itself. The hash of the first match's link, or null. */
export function linkedHashOnScreen(link) {
  const found = document.querySelector(link)
  const anchor = found === null ? null : found.matches('a[href]') ? found : found.querySelector('a[href]')
  const href = anchor?.getAttribute('href') ?? ''
  const at = href.indexOf('#')
  return at < 0 ? null : href.slice(at)
}
