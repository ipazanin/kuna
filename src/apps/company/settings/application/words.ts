import type { CivilDate } from '../../../../shared/calendar/civilDate'
import { dayLabel } from '../../../../shared/calendar/dayLabel'
import { language } from '../../../../shared/text/language'
import { withFullStop } from '../../../../shared/text/withFullStop'
import { plural } from '../../../../shared/text/translation'
import type { EnglishForms, Translation } from '../../../../shared/text/translation'
import type { SlugRefusal } from '../../workbook/domain/slug'
import { words as bookProblemWords } from '../../workbook/application/words'
import { en as bookEn, hr as bookHr } from '../../workbook/domain/words'
import type { AccountRefusal } from '../domain/accountGuards'
import { settingsErrors } from '../domain/settings'
import type { Settings, SettingsField } from '../domain/settings'
import type { SettingProblem } from '../domain/settingProblem'

// Croatian addresses the reader as vi, written lowercase inside a sentence. Buttons take the short imperative: Spremi, Poništi, Obriši.

/** A refused change to the accounts in one language's words. */
function accountRefusalIn(said: typeof en.accounts, book: { readonly slugRefusal: (refusal: SlugRefusal) => string; readonly notAnIban: (iban: string) => string }, refusal: AccountRefusal): string {
  switch (refusal.kind) {
    case 'name':
      return book.slugRefusal(refusal.refusal)
    case 'keeps-iban':
      return said.keepsIban(refusal.account)
    case 'not-an-iban':
      return book.notAnIban(refusal.iban)
    case 'on-another-account':
      return said.onAnotherAccount(refusal.iban, refusal.account)
    case 'on-a-client':
      return said.onAClient(refusal.iban, refusal.client)
  }
}

export const en = {
  /** Why a write to the settings tab is refused. */
  settings: {
    keyOnRows: (key: string, rows: number) => `The settings tab sets "${key}" on ${rows} rows. Keep one of them in an export and open that file again.`,
  },
  /** Why a change to the accounts tab is refused. */
  accounts: {
    keepsIban: (slug: string) => `"${slug}" keeps its IBAN, since ledger rows name the account and the app files no statement whose IBAN the accounts tab does not name.`,
    onAnotherAccount: (iban: string, account: string) => `${iban} is already the IBAN of the ${account} account, and the app files each statement by its IBAN, so one IBAN names one account.`,
    onAClient: (iban: string, client: string) => `${iban} is the IBAN of the client ${client}, so the rules would read its payments as transfers between your own accounts.`,
  },
  accountRefusal: (refusal: AccountRefusal): string => accountRefusalIn(en.accounts, bookEn, refusal),
  /** Why an account's periods cannot be written, short enough for the field under them. */
  sources: {
    filed: (firstOpen: CivilDate) => `Those days' VAT return is filed. Give another source days from ${dayLabel(firstOpen)} on.`,
    rowsOfAnotherSource: (count: number) =>
      `${count === 1 ? 'One row' : `${count} rows`} of the old source would stay on days the new source fills. Save from Settings, Accounts, which takes them out.`,
    undoAfterHandover: 'The new source has brought rows on those days since, so Undo would keep both. Move the day back in Settings, Accounts instead.',
  },
  /** What names a category or an account outside its tab, as a refusal and the editor's lock say it. */
  uses: {
    ledgerRows: (count: number): EnglishForms => ({ one: `${count} ledger row`, other: `${count} ledger rows` }),
    splitParts: (count: number): EnglishForms => ({ one: `${count} split part`, other: `${count} split parts` }),
    rule: (id: string) => `the rule ${id}`,
    rules: (ids: string) => `the rules ${ids}`,
    ruleWithoutId: 'one without an id',
  },
}

export const hr: Translation<typeof en> = {
  settings: {
    keyOnRows: (key, rows) =>
      `Postavka „${key}” postavljena je u ${rows} ${plural({ one: 'retku', few: 'retka', other: 'redaka' }, rows)} kartice postavki. U izvozu zadržite jedan od njih i ponovno otvorite tu datoteku.`,
  },
  accounts: {
    keepsIban: (slug) => `„${slug}” zadržava svoj IBAN jer ga stavke evidencije navode, a aplikacija ne sprema izvod čiji IBAN nije među računima u banci.`,
    onAnotherAccount: (iban, account) => `${iban} već je IBAN računa u banci „${account}”, a aplikacija svaki izvod sprema po IBAN-u, pa jedan IBAN označava jedan račun.`,
    onAClient: (iban, client) => `${iban} je IBAN klijenta „${client}”, pa bi pravila njegove uplate čitala kao prijenose između vaših računa.`,
  },
  accountRefusal: (refusal) => accountRefusalIn(hr.accounts, bookHr, refusal),
  sources: {
    filed: (firstOpen) => `Prijava PDV-a za te dane je predana. ${withFullStop(`Drugom izvoru dajte dane od ${dayLabel(firstOpen)}`)}`,
    rowsOfAnotherSource: (count) =>
      `${plural({ one: `${count} stavka starog izvora ostala bi`, few: `${count} stavke starog izvora ostale bi`, other: `${count} stavki starog izvora ostalo bi` }, count)} na danima koje puni novi izvor. Spremite u Postavkama, Računi, koje ih uklanjaju.`,
    undoAfterHandover: 'Novi izvor od tada je donio stavke za te dane, pa bi poništavanje zadržalo obje. Umjesto toga vratite dan u Postavkama, Računi.',
  },
  uses: {
    ledgerRows: (count) => ({ one: `${count} stavka evidencije`, few: `${count} stavke evidencije`, other: `${count} stavki evidencije` }),
    splitParts: (count) => ({ one: `${count} dio podjele`, few: `${count} dijela podjele`, other: `${count} dijelova podjele` }),
    rule: (id) => `pravilo „${id}”`,
    rules: (ids) => `pravila ${ids}`,
    ruleWithoutId: 'jedno bez oznake',
  },
}

export const words = language === 'hr' ? hr : en

/** What is wrong with settings typed in the app, by field, in the screen's words. */
export function settingsErrorsInWords(settings: Settings): Partial<Record<SettingsField, string>> {
  const worded: Partial<Record<SettingsField, string>> = {}
  for (const [field, problem] of Object.entries(settingsErrors(settings)) as [SettingsField, SettingProblem][]) {
    worded[field] = bookProblemWords.bookProblem(problem)
  }
  return worded
}
