import type { PeriodsChangeRefusal } from '../../../../shared/app/accountSource'
import type { CivilDate } from '../../../../shared/calendar/civilDate'
import { dayLabel } from '../../../../shared/calendar/dayLabel'
import { language } from '../../../../shared/text/language'
import { withFullStop } from '../../../../shared/text/withFullStop'
import { plural } from '../../../../shared/text/translation'
import type { EnglishForms, Translation } from '../../../../shared/text/translation'
import type { SlugRefusal } from '../../workbook/domain/slug'
import { en as bookEn, hr as bookHr } from '../../workbook/application/recordWords'
import type { AccountRefusal, AccountUse } from '../domain/accountGuards'

// Croatian addresses the reader as vi, written lowercase inside a sentence.

/** What names an account, such as "3 ledger rows", in the language of the words given. */
function accountUseIn(said: typeof en, use: AccountUse): string {
  return plural(said.ledgerRows(use.count), use.count)
}

/** A refused change to the accounts in one language's words. */
function accountRefusalIn(said: typeof en, book: { readonly slugRefusal: (refusal: SlugRefusal) => string; readonly notAnIban: (iban: string) => string }, refusal: AccountRefusal): string {
  switch (refusal.kind) {
    case 'name':
      return book.slugRefusal(refusal.refusal.kind === 'in-use' ? { ...refusal.refusal, uses: refusal.refusal.uses.map((use) => accountUseIn(said, use)) } : refusal.refusal)
    case 'keeps-iban':
      return said.accounts.keepsIban(refusal.account)
    case 'not-an-iban':
      return book.notAnIban(refusal.iban)
    case 'on-another-account':
      return said.accounts.onAnotherAccount(refusal.iban, refusal.account)
    case 'on-a-client':
      return said.accounts.onAClient(refusal.iban, refusal.client)
  }
}

export const en = {
  /** Why a change to the accounts tab is refused. */
  accounts: {
    keepsIban: (slug: string) => `"${slug}" keeps its IBAN, since ledger rows name the account and the app files no statement whose IBAN the accounts tab does not name.`,
    onAnotherAccount: (iban: string, account: string) => `${iban} is already the IBAN of the ${account} account, and the app files each statement by its IBAN, so one IBAN names one account.`,
    onAClient: (iban: string, client: string) => `${iban} is the IBAN of the client ${client}, so the rules would read its payments as transfers between your own accounts.`,
  },
  accountRefusal: (refusal: AccountRefusal): string => accountRefusalIn(en, bookEn, refusal),
  accountUse: (use: AccountUse): string => accountUseIn(en, use),
  /** Why an account's periods cannot be written, short enough for the field under them. */
  sources: {
    filed: (firstOpen: CivilDate) => `Those days' VAT return is filed. Give another source days from ${dayLabel(firstOpen)} on.`,
    rowsOfAnotherSource: (count: number) =>
      `${count === 1 ? 'One row' : `${count} rows`} of the old source would stay on days the new source fills. Save on the account's edit page, which takes them out.`,
    undoAfterHandover: "The new source has brought rows on those days since, so Undo would keep both. Move the day back on the account's edit page instead.",
  },
  /** What names an account outside its tab, as a refusal and the edit page's lock say it. */
  ledgerRows: (count: number): EnglishForms => ({ one: `${count} ledger row`, other: `${count} ledger rows` }),
}

export const hr: Translation<typeof en> = {
  accounts: {
    keepsIban: (slug) => `„${slug}” zadržava svoj IBAN jer ga stavke evidencije navode, a aplikacija ne sprema izvod čiji IBAN nije među računima u banci.`,
    onAnotherAccount: (iban, account) => `${iban} već je IBAN računa u banci „${account}”, a aplikacija svaki izvod sprema po IBAN-u, pa jedan IBAN označava jedan račun.`,
    onAClient: (iban, client) => `${iban} je IBAN klijenta „${client}”, pa bi pravila njegove uplate čitala kao prijenose između vaših računa.`,
  },
  accountRefusal: (refusal) => accountRefusalIn(hr, bookHr, refusal),
  accountUse: (use) => accountUseIn(hr, use),
  sources: {
    filed: (firstOpen) => `Prijava PDV-a za te dane je predana. ${withFullStop(`Drugom izvoru dajte dane od ${dayLabel(firstOpen)}`)}`,
    rowsOfAnotherSource: (count) =>
      `${plural({ one: `${count} stavka starog izvora ostala bi`, few: `${count} stavke starog izvora ostale bi`, other: `${count} stavki starog izvora ostalo bi` }, count)} na danima koje puni novi izvor. Spremite na stranici za uređivanje računa, koja ih uklanja.`,
    undoAfterHandover: 'Novi izvor od tada je donio stavke za te dane, pa bi poništavanje zadržalo obje. Umjesto toga vratite dan na stranici za uređivanje računa.',
  },
  ledgerRows: (count) => ({ one: `${count} stavka evidencije`, few: `${count} stavke evidencije`, other: `${count} stavki evidencije` }),
}

export const words = language === 'hr' ? hr : en

/** A refused change of an account's periods, in one language's words. */
export function periodsRefusalIn(said: typeof en, refusal: PeriodsChangeRefusal, undoing: boolean): string {
  if (refusal.kind === 'filed') return said.sources.filed(refusal.firstOpen)
  return undoing ? said.sources.undoAfterHandover : said.sources.rowsOfAnotherSource(refusal.count)
}
