import type { SpendingRule, SpendingRuleCondition } from '../../workbook/domain/spendingRule'
import { formatPlainAmount } from '../../../../shared/money/moneyFormat'
import { groupedIban } from '../../../../shared/text/iban'
import { language } from '../../../../shared/text/language'
import { listInWords } from '../../../../shared/text/listInWords'
import type { CroatianForms, EnglishForms, Translation } from '../../../../shared/text/translation'

// Croatian addresses the reader as vi, written lowercase inside a sentence. A statement is izvod, an export izvoz and a row stavka. A column's name stays as the file writes it.

export const en = {
  feeOn: (description: string) => `Fee on ${description}`,
  doesNotTie: (opening: string, rows: string, reached: string, closing: string, gap: string) =>
    `The statement does not add up: the opening balance ${opening} and its rows ${rows} reach ${reached}, but the printed closing balance is ${closing}, ${gap} apart.`,
  /** The choice that applies a changed rule to the rows that come later and leaves the rows already in the book. */
  onlyNewRows: 'Only new rows',
  rules: {
    quoted: (fragment: string) => `“${fragment}”`,
    tests: {
      payee_is: 'Payee is',
      payee_contains: 'Payee contains',
      payee_starts_with: 'Payee starts with',
      payee_matches: 'Payee matches the regular expression',
      iban_is: "Other side's IBAN is",
      iban_none: 'Has no IBAN',
      description_contains: 'Description contains',
      description_starts_with: 'Description starts with',
      description_matches: 'Description matches the regular expression',
      money_in: 'Money in',
      money_out: 'Money out',
      amount_at_least: 'Amount at least',
      amount_at_most: 'Amount at most',
      accounts: 'Account is',
      days: 'Day of the month',
      currencies: 'Currency is',
    },
    not: (test: string) => `Not: ${test}`,
    dayRange: (firstNumber: number, lastNumber: number) => `${firstNumber}–${lastNumber}`,
    apply: {
      title: 'Apply to rows already in the book?',
      changes: (count: number): EnglishForms => ({ one: '1 row already in the book would change.', other: `${count} rows already in the book would change.` }),
      kept: "Rows you filed yourself keep their category either way. Apply adds the rule's labels to them.",
      keptCategory: 'Rows you filed yourself keep their category either way.',
      nothing: 'No row already in the book would change. The rule files the rows that come later.',
      joins: 'A rule with these conditions is already there, so this changes it.',
      apply: 'Apply',
      refile: 'Re-file the rows',
      leave: 'Leave the rows as filed',
    },
  },
}

export const hr: Translation<typeof en> = {
  feeOn: (description) => `Naknada za ${description}`,
  doesNotTie: (opening, rows, reached, closing, gap) =>
    `Izvod se ne slaže: početno stanje ${opening} i njegovi retci ${rows} daju ${reached}, a ispisano završno stanje je ${closing}, razlika ${gap}.`,
  onlyNewRows: 'Samo nove stavke',
  rules: {
    quoted: (fragment) => `„${fragment}”`,
    tests: {
      payee_is: 'Primatelj je',
      payee_contains: 'Primatelj sadrži',
      payee_starts_with: 'Primatelj počinje s',
      payee_matches: 'Primatelj odgovara regularnom izrazu',
      iban_is: 'IBAN druge strane je',
      iban_none: 'Nema IBAN',
      description_contains: 'Opis sadrži',
      description_starts_with: 'Opis počinje s',
      description_matches: 'Opis odgovara regularnom izrazu',
      money_in: 'Uplata',
      money_out: 'Isplata',
      amount_at_least: 'Iznos najmanje',
      amount_at_most: 'Iznos najviše',
      accounts: 'Račun je',
      days: 'Dan u mjesecu',
      currencies: 'Valuta je',
    },
    not: (test) => `Nije: ${test}`,
    dayRange: (firstNumber, lastNumber) => `${firstNumber}–${lastNumber}`,
    apply: {
      title: 'Primijeniti na stavke koje su već u knjizi?',
      changes: (count): CroatianForms => ({
        one: `Promijenila bi se ${count} stavka koja je već u knjizi.`,
        few: `Promijenile bi se ${count} stavke koje su već u knjizi.`,
        other: `Promijenilo bi se ${count} stavki koje su već u knjizi.`,
      }),
      kept: 'Stavke koje ste sami razvrstali u svakom slučaju zadržavaju kategoriju. Primijeni im dodaje oznake pravila.',
      keptCategory: 'Stavke koje ste sami razvrstali u svakom slučaju zadržavaju kategoriju.',
      nothing: 'Nijedna stavka koja je već u knjizi ne bi se promijenila. Pravilo razvrstava stavke koje stignu kasnije.',
      joins: 'Pravilo s ovim uvjetima već postoji, pa ga ovo mijenja.',
      apply: 'Primijeni',
      refile: 'Ponovno razvrstaj stavke',
      leave: 'Ostavi stavke kako jesu',
    },
  },
}

export const words = language === 'hr' ? hr : en

/** What a condition's values read as: words in quotes, an IBAN in groups, an amount with no sign or currency, since the row's account gives both. */
function valuesOf(condition: SpendingRuleCondition, accountName: (id: string) => string): readonly string[] {
  if ('values' in condition) return condition.test === 'iban_is' ? condition.values.map(groupedIban) : condition.values.map(words.rules.quoted)
  if ('amount' in condition) return [formatPlainAmount(condition.amount)]
  if ('accounts' in condition) return condition.accounts.map(accountName)
  if ('currencies' in condition) return condition.currencies
  if ('days' in condition) return [words.rules.dayRange(condition.days.from, condition.days.to)]
  return []
}

/** What a condition looks for, without its test, such as “caffe” or “coffee”. */
export function conditionValuesOf(condition: SpendingRuleCondition, accountName: (id: string) => string): string {
  return listInWords(valuesOf(condition, accountName), 'or')
}

/** What a condition tests, as a person reads it, such as Payee contains “caffe” or “coffee”. */
export function conditionTestOf(condition: SpendingRuleCondition, accountName: (id: string) => string): string {
  const values = conditionValuesOf(condition, accountName)
  const test = values === '' ? words.rules.tests[condition.test] : `${words.rules.tests[condition.test]} ${values}`
  return condition.not ? words.rules.not(test) : test
}

/** What a rule tests, one condition after the other, for a button's name, a warning or a card. */
export function ruleTestOf(rule: Pick<SpendingRule, 'conditions'>, accountName: (id: string) => string): string {
  return rule.conditions.map((condition) => conditionTestOf(condition, accountName)).join(' · ')
}
