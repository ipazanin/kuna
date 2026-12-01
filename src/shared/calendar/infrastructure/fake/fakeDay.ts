import { parseCivilDate, today } from '../../civilDate'
import type { CivilDate } from '../../civilDate'

/**
 * The day `?day=` names, or today where it names none or a day that does not exist. Every fake world of the fake build dates
 * its rows from it, so a check that builds files for a day sees them line up with what the page seeds.
 */
export function fakeDayHere(): CivilDate {
  const requested = new URLSearchParams(window.location.search).get('day')
  return (requested === null ? null : parseCivilDate(requested)) ?? today()
}
