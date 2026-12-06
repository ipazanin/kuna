import { computed } from 'vue'

import type { AppHomeCard, HomeAmount, HomeCardAction } from '../../../../shared/app/appContribution'
import type { PortfolioFigures } from '../../holdings/domain/portfolioFigures'
import { RECORD_NOTES_OF_EVERY_LANGUAGE } from '../../imports/application/recordNotes'
import { pricesDay } from '../../prices/application/pricesUpdate'
import { useFetchToday } from '../../prices/presentation/useFetchToday'
import type { FetchToday } from '../../prices/presentation/useFetchToday'
import { usePrices } from '../../prices/presentation/usePrices'
import { words as pricesWords } from '../../prices/presentation/words'
import { shortDayLabel } from '../../../../shared/calendar/dayLabel'
import type { CivilDate } from '../../../../shared/calendar/civilDate'
import { pricesAge } from '../../prices/domain/priceBook'
import { gapsInFigures } from '../../holdings/domain/priceGaps'
import type { PriceGap } from '../../holdings/domain/priceGaps'
import { taxReminder } from '../../tax/domain/taxReminders'
import { useTaxShown } from '../../tax/presentation/useTaxShown'
import type { TaxReminder } from '../../tax/domain/taxReminders'
import { plural } from '../../../../shared/text/translation'
import { shownPortfolio } from './shownPortfolio'
import { words } from './words'

function reminderText(reminder: TaxReminder): string {
  const day = shortDayLabel(reminder.due)
  switch (reminder.kind) {
    case 'ino-doh':
      return words.inoDohBy(day)
    case 'joppd':
      return words.joppdBy(day)
    case 'payments':
      return plural(words.taxOnPayments(reminder.count, day), reminder.count)
  }
}

const taxShown = useTaxShown()
const prices = usePrices()

/**
 * Value and Total gain, with the day's change between them once a Fetch today click has run today. It reads Today while
 * a quote counts and Last day when the click brought nothing newer than the closes. Without a click the card stays as it was.
 */
export function homeAmounts(figures: PortfolioFigures, clickedToday: boolean): HomeAmount[] {
  const day: HomeAmount[] =
    clickedToday && figures.lastDay !== null ? [{ label: figures.lastDay.quoted === undefined ? words.lastDay : words.today, cents: figures.lastDay.change, tone: 'outcome' }] : []
  return [{ label: words.value, cents: figures.value }, ...day, { label: words.totalGain, cents: figures.totalGain, tone: 'outcome' }]
}

/** The card's Fetch today button with what its last click left to say, hidden while a click would ask no vendor. */
export function fetchTodayAction(fetchToday: FetchToday): HomeCardAction | null {
  if (fetchToday.blocked.value !== null && !fetchToday.busy.value) {
    return null
  }
  return { label: pricesWords.today.fetch, icon: 'i-lucide-refresh-cw', busy: fetchToday.busy.value, note: fetchToday.outcome.value, run: () => fetchToday.run() }
}

/**
 * What the card says beside its figures: when every price is late, how many holdings it leaves out or counts at a late
 * price, or else the nearest tax date. The prices come first, since the card's own figures rest on them.
 */
export function homeWaiting(gaps: readonly PriceGap[], newestLate: CivilDate | null, tax: TaxReminder | null): string | null {
  const notCurrent = gapsInFigures(gaps).length
  if (newestLate !== null) {
    return words.pricesFrom(shortDayLabel(newestLate))
  }
  if (notCurrent > 0) {
    return plural(words.pricesToCheck(notCurrent), notCurrent)
  }
  return tax === null ? null : reminderText(tax)
}

/**
 * The Investments card on the Kuna home: the value, the day's change once Fetch today ran, the total gain with its sign,
 * and what it says beside them, as `homeWaiting` picks it. Fetch today shows while a click would ask a vendor. A file
 * with no transactions shows what the app keeps, and one with them waits for this browser's copy of its prices.
 */
export const INVESTMENTS_HOME_CARD: AppHomeCard = {
  icon: 'i-lucide-trending-up',
  purpose: words.purpose,
  figures: () =>
    shownPortfolio(({ book, sources, figures, gaps }) => {
      const age = pricesAge(figures.holdings)
      const tax = taxReminder(book, sources.rates, RECORD_NOTES_OF_EVERY_LANGUAGE, sources.today, taxShown.value)
      return {
        // The click's day is the Zagreb day, so it is held against the Zagreb day now, not this device's.
        amounts: homeAmounts(figures, prices.state.quoted?.day === pricesDay(new Date().toISOString())),
        waiting: homeWaiting(gaps, age?.late === true ? age.newest : null, tax),
      }
    }),
  useAction() {
    const fetchToday = useFetchToday()
    return computed(() => fetchTodayAction(fetchToday))
  },
}
