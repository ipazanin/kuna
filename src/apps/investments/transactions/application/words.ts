import type { TransactionFault, TransactionFaults, TransactionTexts } from '../domain/transactionDraft'
import { civilDate } from '../../../../shared/calendar/civilDate'
import type { CivilDate } from '../../../../shared/calendar/civilDate'
import { dayLabel } from '../../../../shared/calendar/dayLabel'
import { language } from '../../../../shared/text/language'
import { withFullStop } from '../../../../shared/text/withFullStop'
import type { Translation } from '../../../../shared/text/translation'

// Croatian addresses the reader as vi, written lowercase inside a sentence. A holding is pozicija.

export const en = {
  lines: {
    exchanged: (sold: string, bought: string) => `${sold} into ${bought}`,
    ratio: (newUnits: number, oldUnits: number) => `${newUnits} for ${oldUnits}`,
    spunOff: (received: string, parent: string) => `${received} from ${parent}`,
  },
  form: { alreadyHeldNote: 'Added with a holding, to pay for it' },
  errors: {
    holding: 'Pick a holding',
    account: 'Pick an account',
    otherAccount: 'Another account than the one it leaves',
    date: (example: CivilDate) => `A date, such as ${dayLabel(example)}`,
    units: 'A number above zero, such as 0.25',
    price: 'A price of zero or more, such as 158.96',
    handPrice: 'A price above zero, such as 10.42',
    amount: 'An amount above zero',
    fees: 'An amount, or blank',
    brokerWorth: 'An amount above zero, or blank',
    withheld: 'Zero or more, and no more than the gross amount',
    reversalNote: 'A note saying which payment it reverses',
    rate: 'A rate above zero, such as 1.0850',
    currency: 'Pick a currency',
    otherCurrency: 'Another currency than the one sold',
    wholeNumber: 'A whole number above zero',
    sameUnits: 'New and old differ in a split',
    share: 'A share from 0 to 100',
    otherHolding: 'Another holding than the one it came from',
    receivedCurrency: (currency: string) => `A holding quoted in ${currency}, as the one it came from`,
    mailOwns: (account: string) => `IBKR report by mail brings the rows of "${account}". Pick an account you keep by hand.`,
  },
}

export const hr: Translation<typeof en> = {
  lines: {
    exchanged: (sold, bought) => `${sold} u ${bought}`,
    ratio: (newUnits, oldUnits) => `${newUnits} za ${oldUnits}`,
    spunOff: (received, parent) => `${received} iz ${parent}`,
  },
  form: { alreadyHeldNote: 'Dodano uz poziciju, kao njezino plaćanje' },
  errors: {
    holding: 'Odaberi poziciju',
    account: 'Odaberi račun',
    otherAccount: 'Drugi račun od onoga s kojeg odlazi',
    date: (example) => `Datum, na primjer ${dayLabel(example)}`,
    units: 'Broj veći od nule, na primjer 0,25',
    price: 'Cijena od nule naviše, na primjer 158,96',
    handPrice: 'Cijena veća od nule, na primjer 10,42',
    amount: 'Iznos veći od nule',
    fees: 'Iznos ili prazno',
    brokerWorth: 'Iznos veći od nule ili prazno',
    withheld: 'Nula ili više i ne više od bruto iznosa',
    reversalNote: 'Napomena koja kaže koju isplatu poništava',
    rate: 'Tečaj veći od nule, na primjer 1,0850',
    currency: 'Odaberi valutu',
    otherCurrency: 'Druga valuta od prodane',
    wholeNumber: 'Cijeli broj veći od nule',
    sameUnits: 'Kod podjele se novi i stari broj razlikuju',
    share: 'Udio od 0 do 100',
    otherHolding: 'Druga pozicija od one iz koje dolazi',
    receivedCurrency: (currency) => `Pozicija koja kotira u ${currency}, kao i ona iz koje dolazi`,
    mailOwns: (account) => `${withFullStop(`Izvješće IBKR-a poštom donosi retke računa „${account}”`)} Odaberite račun koji vodite ručno.`,
  },
}

export const words = language === 'hr' ? hr : en

/** The sentence under each field of the transaction's form. */
export type TransactionErrors = Partial<Record<keyof TransactionTexts, string>>

const EXAMPLE_DAY = civilDate(2026, 10, 12)

function faultText(fault: TransactionFault): string {
  switch (fault.kind) {
    case 'date':
      return words.errors.date(EXAMPLE_DAY)
    case 'receivedCurrency':
      return words.errors.receivedCurrency(fault.currency)
    case 'mailOwns':
      return words.errors.mailOwns(fault.account)
    default:
      return words.errors[fault.kind]
  }
}

/** What the form says under each field a draft found wrong. */
export function transactionErrors(faults: TransactionFaults): TransactionErrors {
  return Object.fromEntries(Object.entries(faults).map(([field, fault]) => [field, faultText(fault)]))
}
