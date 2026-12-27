import type { CivilDate } from '../../../../../../shared/calendar/civilDate'
import { dayLabel } from '../../../../../../shared/calendar/dayLabel'
import { withFullStop } from '../../../../../../shared/text/withFullStop'
import { listInWords } from '../../../../../../shared/text/listInWords'
import type { Translation } from '../../../../../../shared/text/translation'

// Croatian addresses the reader as vi, written lowercase inside a sentence. Buttons take the short imperative: Spremi, Poništi, Obriši.
// A field and an item keep their names as the plan tab stores them, such as owner_pay_scenario and month.
// A plan row is redak plana.

export const en = {
  /** What stops the plan tab from being planned with, year by year. */
  guards: {
    oneDividend: (year: number, months: readonly number[]) => `The plan for ${year} pays a dividend in ${listInWords(months.map((month) => `month ${month}`))}. Plan one payout a year.`,
    switchesOnce: (year: number, days: readonly CivilDate[]) => `The owner pay of ${year} switches on ${listInWords(days)}. A year's plan switches once, from one scenario to another.`,
    switchOnNewYear: (scenario: string, year: number) => `The switch to ${scenario} is dated 1 January ${year}, which leaves the first scenario no day. Leave its date blank instead.`,
    noOpening: (scenario: string | undefined, day: CivilDate | null | undefined, year: number) =>
      `The owner pay switches to ${scenario} on ${day}, but no row without a date sets it before then. Add the scenario ${year} starts with.`,
    notOnTab: (year: number, scenario: string) => `The owner pay of ${year} names ${scenario}, which is not on the scenarios tab.`,
    otherYear: (year: number, scenario: string, scenarioYear: number) => `The owner pay of ${year} names ${scenario}, a scenario for ${scenarioYear}.`,
    stopped: (year: number, reason: string) => `The owner pay of ${year}: ${reason}`,
  },
}

export const hr: Translation<typeof en> = {
  guards: {
    oneDividend: (year, months) => `Plan za ${year}. isplaćuje dividendu u mjesecima ${listInWords(months.map(String))}. Planirajte jednu isplatu godišnje.`,
    switchesOnce: (year, days) => `Isplate vlasniku za ${year}. mijenjaju se ${listInWords(days.map(dayLabel))} Plan godine mijenja se jednom, s jednog scenarija na drugi.`,
    switchOnNewYear: (scenario, year) => `Prijelaz na „${scenario}” datiran je 1. siječnja ${year}., pa prvom scenariju ne ostaje nijedan dan. Umjesto toga ostavite datum prazan.`,
    noOpening: (scenario, day, year) =>
      `Isplate vlasniku prelaze na „${scenario}” ${day === null || day === undefined ? '' : withFullStop(dayLabel(day))}, ali nijedan redak bez datuma ne postavlja ih prije toga. Dodajte scenarij kojim ${year}. počinje.`,
    notOnTab: (year, scenario) => `Isplate vlasniku za ${year}. navode „${scenario}”, kojeg nema na listu „scenarios”.`,
    otherYear: (year, scenario, scenarioYear) => `Isplate vlasniku za ${year}. navode „${scenario}”, scenarij za ${scenarioYear}.`,
    stopped: (year, reason) => `Isplate vlasniku za ${year}.: ${reason}`,
  },
}
