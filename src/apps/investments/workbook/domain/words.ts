import type { Mix } from './mixGroup'
import { language } from '../../../../shared/text/language'
import type { Translation } from '../../../../shared/text/translation'

// Croatian addresses the reader as vi, written lowercase inside a sentence. Buttons take the short imperative: Spremi, Poništi, Obriši.
// A field keeps its name as the file stores it, such as source_symbol.

export const en = {
  sides: { buy: 'Buy', sell: 'Sell' },
  incomeKinds: { dividend: 'Dividend', coupon: 'Coupon', interest: 'Interest', lending: 'Stock lending', referral: 'Referral credit', other: 'Other income' },
  movementKinds: { deposit: 'Deposit', withdrawal: 'Withdrawal', fee: 'Fee', 'fee-refund': 'Fee refund' },
  mixes: { sector: 'sector', currency: 'currency', country: 'country', class: 'class', account: 'account' } satisfies Record<Mix, string>,
  /** Each setting by the label its screen shows, which a change to it and any sentence naming it read. */
  settingLabels: { surtaxCity2023: 'Your city in 2023' },
}

export const hr: Translation<typeof en> = {
  sides: { buy: 'Kupnja', sell: 'Prodaja' },
  incomeKinds: { dividend: 'Dividenda', coupon: 'Kupon', interest: 'Kamata', lending: 'Posudba dionica', referral: 'Nagrada za preporuku', other: 'Drugi prihod' },
  movementKinds: { deposit: 'Uplata', withdrawal: 'Isplata', fee: 'Naknada', 'fee-refund': 'Povrat naknade' },
  mixes: { sector: 'sektor', currency: 'valuta', country: 'država', class: 'klasa', account: 'račun' },
  settingLabels: { surtaxCity2023: 'Vaš grad u 2023.' },
}

export const words = language === 'hr' ? hr : en
