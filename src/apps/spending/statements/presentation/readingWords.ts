import type { CivilDate } from '../../../../shared/calendar/civilDate'
import { daySpanInText } from '../../../../shared/calendar/dayLabel'
import { language } from '../../../../shared/text/language'
import type { CroatianForms, EnglishForms, Translation } from '../../../../shared/text/translation'

// Croatian addresses the reader as vi, written lowercase inside a sentence. A statement is izvod and an export izvoz. A column's name stays as the file writes it.
// These word what a reader made of a statement file or of the bank sync's answer: why it read nothing, what it left out or noticed, and what its dry run did beside the rows.

export const en = {
  refused: {
    noColumn: (column: string) => `The file has no ${column} column`,
    notADay: (line: number, text: string) => `Row ${line} of the file starts on "${text}", which is not a date`,
    notAnAmount: (line: number, text: string) => `Row ${line} of the file holds "${text}", which is not an amount`,
    notReadable: (line: number, column: string, text: string) => `Row ${line} of the file holds "${text}" in its ${column} column, which cannot be read`,
    noKind: (line: number) => `Row ${line} of the file is no kind of row the recipe knows`,
    notACurrency: (line: number, text: string) => `Row ${line} of the file is in "${text}", which is not a currency code such as EUR or USD`,
    manyAccounts: (bank: string, names: string, currency: string) => `More than one open ${bank} account keeps ${currency}: ${names}. Close the one the file is not for`,
    noRecipe: (misses: string) => `No recipe reads this file: ${misses}`,
    recipeMiss: (recipe: string, column: string) => `${recipe} needs a ${column} column`,
    addToBringIn: (accounts: string, bank: string) => `Add ${accounts} at ${bank} to bring in this file`,
    addToBringInSavings: (accounts: string, bank: string) => `Add ${accounts} at ${bank} to bring in the savings rows left out`,
    bankAccounts: (_count: number, currencies: string): EnglishForms => ({ one: `a bank account in ${currencies}`, other: `bank accounts in ${currencies}` }),
    savingsAccounts: (_count: number, currencies: string): EnglishForms => ({ one: `a savings account in ${currencies}`, other: `savings accounts in ${currencies}` }),
  },
  notes: {
    notCompleted: (count: number): EnglishForms => ({ one: '1 reverted or declined row left out.', other: `${count} reverted or declined rows left out.` }),
    savingsLeftOut: (count: number, currencies: string): EnglishForms => ({
      one: `1 savings row left out, since no Revolut savings account keeps ${currencies}.`,
      other: `${count} savings rows left out, since no Revolut savings account keeps ${currencies}.`,
    }),
    otherProduct: (count: number, product: string): EnglishForms => ({ one: `1 row of the product "${product}" left out.`, other: `${count} rows of the product "${product}" left out.` }),
    products: { current: 'Current', savings: 'Savings' },
    balanceDiffers: (product: string, balance: string, worked: string) => `The export's last ${product} balance is ${balance}, but its rows add up to ${worked}, so a row may be missing.`,
    zeroLeftOut: (count: number, account: string): EnglishForms => ({ one: `1 row of ${account} without an amount left out.`, other: `${count} rows of ${account} without an amount left out.` }),
    otherCurrencyLeftOut: (count: number, currency: string): EnglishForms => ({
      one: `1 row in ${currency} left out, since no account keeps ${currency}.`,
      other: `${count} rows in ${currency} left out, since no account keeps ${currency}.`,
    }),
    unreadableLeftOut: (count: number, account: string): EnglishForms => ({
      one: `1 row of ${account} left out, since its day or amount cannot be read.`,
      other: `${count} rows of ${account} left out, since their day or amount cannot be read.`,
    }),
    balanceNotRead: (accounts: string, reason: string) => `The balance of ${accounts} was not checked, since the bank did not give it: ${reason}`,
  },
  leftOut: {
    beforeOpening: (count: number, account: string, day: string): EnglishForms => ({
      one: `1 row of ${account} left out, since it is dated before the account opened on ${day}.`,
      other: `${count} rows of ${account} left out, since they are dated before the account opened on ${day}.`,
    }),
    notTaken: (count: number, account: string, days: string, source: string): EnglishForms => ({
      one: `1 row of ${account} from ${days} left out, since its rows of those days come ${source}.`,
      other: `${count} rows of ${account} from ${days} left out, since its rows of those days come ${source}.`,
    }),
    /** Where an account's rows of a day come from, as the end of a sentence. */
    sourceOfDays: { 'bank-link': 'from the bank link', 'provider-file': 'from its statement file', 'by-hand': 'by hand' },
    outsideDays: (count: number, from: CivilDate, to: CivilDate): EnglishForms => ({
      one: `1 row left out, since the file brings only the days ${daySpanInText({ from, to })}.`,
      other: `${count} rows left out, since the file brings only the days ${daySpanInText({ from, to })}.`,
    }),
  },
  dryRun: {
    'pockets-waiting': (count: number): EnglishForms => ({
      one: '1 pocket move counts as a transfer and waits for a Revolut savings account.',
      other: `${count} pocket moves count as transfers and wait for a Revolut savings account.`,
    }),
    'withdrawals-waiting': (count: number): EnglishForms => ({
      one: '1 cash withdrawal counts as a transfer and waits on To review for its cash account.',
      other: `${count} cash withdrawals count as transfers and wait on To review for their cash account.`,
    }),
    'pending-booked': (count: number): EnglishForms => ({
      one: '1 payment the bank had not booked is booked now and keeps how you filed it.',
      other: `${count} payments the bank had not booked are booked now and keep how you filed them.`,
    }),
    'pending-gone': (count: number): EnglishForms => ({
      one: '1 payment the bank had not booked is gone, since the bank no longer lists it.',
      other: `${count} payments the bank had not booked are gone, since the bank no longer lists them.`,
    }),
    'pending-look-alikes': (count: number): EnglishForms => ({
      one: '1 payment the bank has not booked yet looks like a row Kuna has, so it is left out until it books.',
      other: `${count} payments the bank has not booked yet look like rows Kuna has, so they are left out until they book.`,
    }),
  },
}

export const hr: Translation<typeof en> = {
  refused: {
    noColumn: (column) => `Datoteka nema stupac „${column}”`,
    notADay: (line, text) => `Redak ${line} datoteke počinje s „${text}”, što nije datum`,
    notAnAmount: (line, text) => `Redak ${line} datoteke sadrži „${text}”, što nije iznos`,
    notReadable: (line, column, text) => `Redak ${line} datoteke u stupcu ${column} sadrži „${text}”, što se ne može pročitati`,
    noKind: (line) => `Redak ${line} datoteke nije nijedna vrsta retka koju recept poznaje`,
    notACurrency: (line, text) => `Redak ${line} datoteke je u „${text}”, što nije oznaka valute kao EUR ili USD`,
    manyAccounts: (bank, names, currency) => `Valutu ${currency} vodi više otvorenih računa banke ${bank}: ${names}. Zatvorite onaj za koji datoteka nije`,
    noRecipe: (misses) => `Nijedan recept ne čita ovu datoteku: ${misses}`,
    recipeMiss: (recipe, column) => `${recipe} traži stupac „${column}”`,
    addToBringIn: (accounts, bank) => `Dodaj ${accounts} u banci ${bank} za uvoz ove datoteke`,
    addToBringInSavings: (accounts, bank) => `Dodaj ${accounts} u banci ${bank} za uvoz izostavljenih redaka štednje`,
    bankAccounts: (_count, currencies): CroatianForms => ({
      one: `bankovni račun u valuti ${currencies}`,
      few: `bankovne račune u valutama ${currencies}`,
      other: `bankovne račune u valutama ${currencies}`,
    }),
    savingsAccounts: (_count, currencies): CroatianForms => ({
      one: `štedni račun u valuti ${currencies}`,
      few: `štedne račune u valutama ${currencies}`,
      other: `štedne račune u valutama ${currencies}`,
    }),
  },
  notes: {
    notCompleted: (count): CroatianForms => ({
      one: `Izostavljeno poništenih ili odbijenih transakcija: ${count}.`,
      few: `Izostavljeno poništenih ili odbijenih transakcija: ${count}.`,
      other: `Izostavljeno poništenih ili odbijenih transakcija: ${count}.`,
    }),
    savingsLeftOut: (count, currencies): CroatianForms => ({
      one: `Izostavljeno redaka štednje: ${count}, jer nijedan Revolutov štedni račun ne vodi valutu ${currencies}.`,
      few: `Izostavljeno redaka štednje: ${count}, jer nijedan Revolutov štedni račun ne vodi valutu ${currencies}.`,
      other: `Izostavljeno redaka štednje: ${count}, jer nijedan Revolutov štedni račun ne vodi valutu ${currencies}.`,
    }),
    otherProduct: (count, product): CroatianForms => ({
      one: `Izostavljeno redaka proizvoda „${product}”: ${count}.`,
      few: `Izostavljeno redaka proizvoda „${product}”: ${count}.`,
      other: `Izostavljeno redaka proizvoda „${product}”: ${count}.`,
    }),
    products: { current: 'Current', savings: 'Savings' },
    balanceDiffers: (product, balance, worked) => `Zadnje stanje izvoza za ${product} je ${balance}, a njegovi retci daju ${worked}, pa možda neki redak nedostaje.`,
    zeroLeftOut: (count, account): CroatianForms => ({
      one: `Izostavljeno redaka računa ${account} bez iznosa: ${count}.`,
      few: `Izostavljeno redaka računa ${account} bez iznosa: ${count}.`,
      other: `Izostavljeno redaka računa ${account} bez iznosa: ${count}.`,
    }),
    otherCurrencyLeftOut: (count, currency): CroatianForms => ({
      one: `Izostavljeno redaka u valuti ${currency}: ${count}. Nijedan račun ne vodi tu valutu.`,
      few: `Izostavljeno redaka u valuti ${currency}: ${count}. Nijedan račun ne vodi tu valutu.`,
      other: `Izostavljeno redaka u valuti ${currency}: ${count}. Nijedan račun ne vodi tu valutu.`,
    }),
    unreadableLeftOut: (count, account): CroatianForms => ({
      one: `Izostavljeno redaka računa ${account} kojima se ne mogu pročitati dan ili iznos: ${count}.`,
      few: `Izostavljeno redaka računa ${account} kojima se ne mogu pročitati dan ili iznos: ${count}.`,
      other: `Izostavljeno redaka računa ${account} kojima se ne mogu pročitati dan ili iznos: ${count}.`,
    }),
    balanceNotRead: (accounts, reason) => `Stanje računa ${accounts} nije provjereno jer ga banka nije dala: ${reason}`,
  },
  // A Croatian day label ends with its own full stop, so a sentence that ends on a day takes no other.
  leftOut: {
    beforeOpening: (count, account, day): CroatianForms => ({
      one: `Izostavljeno redaka računa ${account}: ${count}, jer je prije otvaranja računa ${day}`,
      few: `Izostavljeno redaka računa ${account}: ${count}, jer su prije otvaranja računa ${day}`,
      other: `Izostavljeno redaka računa ${account}: ${count}, jer su prije otvaranja računa ${day}`,
    }),
    notTaken: (count, account, days, source): CroatianForms => ({
      one: `Izostavljeno redaka računa ${account} ${days}: ${count}, jer retke tih dana dobiva ${source}.`,
      few: `Izostavljeno redaka računa ${account} ${days}: ${count}, jer retke tih dana dobiva ${source}.`,
      other: `Izostavljeno redaka računa ${account} ${days}: ${count}, jer retke tih dana dobiva ${source}.`,
    }),
    sourceOfDays: { 'bank-link': 'iz veze s bankom', 'provider-file': 'iz datoteke izvoda', 'by-hand': 'ručnim unosom' },
    outsideDays: (count, from, to): CroatianForms => {
      const line = `Izostavljeno redaka: ${count}, jer datoteka donosi samo dane ${daySpanInText({ from, to })}`
      return { one: line, few: line, other: line }
    },
  },
  dryRun: {
    'pockets-waiting': (count): CroatianForms => ({
      one: `Prijenos u džep: ${count}. Broji se kao prijenos i čeka Revolutov štedni račun.`,
      few: `Prijenosa u džep: ${count}. Broje se kao prijenosi i čekaju Revolutov štedni račun.`,
      other: `Prijenosa u džep: ${count}. Broje se kao prijenosi i čekaju Revolutov štedni račun.`,
    }),
    'withdrawals-waiting': (count): CroatianForms => ({
      one: `Podizanje gotovine: ${count}. Broji se kao prijenos i na kartici Za pregled čeka račun gotovine.`,
      few: `Podizanja gotovine: ${count}. Broje se kao prijenosi i na kartici Za pregled čekaju račun gotovine.`,
      other: `Podizanja gotovine: ${count}. Broje se kao prijenosi i na kartici Za pregled čekaju račun gotovine.`,
    }),
    'pending-booked': (count): CroatianForms => ({
      one: `${count} plaćanje koje banka još nije bila proknjižila sada je proknjiženo i ostaje razvrstano kako ste ga razvrstali.`,
      few: `${count} plaćanja koja banka još nije bila proknjižila sada su proknjižena i ostaju razvrstana kako ste ih razvrstali.`,
      other: `${count} plaćanja koja banka još nije bila proknjižila sada su proknjižena i ostaju razvrstana kako ste ih razvrstali.`,
    }),
    'pending-gone': (count): CroatianForms => ({
      one: `${count} plaćanje koje banka još nije bila proknjižila uklonjeno je, jer ga banka više ne navodi.`,
      few: `${count} plaćanja koja banka još nije bila proknjižila uklonjena su, jer ih banka više ne navodi.`,
      other: `${count} plaćanja koja banka još nije bila proknjižila uklonjena su, jer ih banka više ne navodi.`,
    }),
    'pending-look-alikes': (count): CroatianForms => ({
      one: `${count} plaćanje koje banka još nije proknjižila nalikuje retku koji Kuna ima, pa je izostavljeno dok se ne proknjiži.`,
      few: `${count} plaćanja koja banka još nije proknjižila nalikuju recima koje Kuna ima, pa su izostavljena dok se ne proknjiže.`,
      other: `${count} plaćanja koja banka još nije proknjižila nalikuju recima koje Kuna ima, pa su izostavljena dok se ne proknjiže.`,
    }),
  },
}

export const words = language === 'hr' ? hr : en
