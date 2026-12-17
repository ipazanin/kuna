import { language } from '../../../../shared/text/language'
import type { Language } from '../../../../shared/text/language'
import { slugInWords } from './slugInWords'

/** The Croatian names of the categories and families new books start with, which Croatian screens show while the file gives no label. */
const SEEDED_NAMES: ReadonlyMap<string, string> = new Map([
  ['unknown', 'Nepoznato'],
  ['income', 'Prihodi'],
  ['operating', 'Poslovni rashodi'],
  ['taxes', 'Porezi'],
  ['owner', 'Vlasnik'],
  ['financing', 'Financiranje'],
  ['neutral', 'Neutralno'],
  ['revenue', 'Prihod'],
  ['grant-income', 'Prihod od potpora'],
  ['client-refund', 'Povrat klijentu'],
  ['other-income', 'Ostali prihodi'],
  ['interest-income', 'Prihodi od kamata'],
  ['software-subscriptions', 'Pretplate na softver'],
  ['equipment', 'Oprema'],
  ['contractors', 'Vanjski suradnici'],
  ['accounting-and-legal', 'Računovodstvo i pravne usluge'],
  ['office-rent', 'Najam ureda'],
  ['office-supplies', 'Uredski materijal'],
  ['telecom', 'Telekomunikacije'],
  ['travel', 'Putovanja'],
  ['representation', 'Reprezentacija'],
  ['car-costs', 'Troškovi automobila'],
  ['car-insurance-interest-tax-and-fees', 'Osiguranje, kamate i pristojbe za automobil'],
  ['insurance', 'Osiguranje'],
  ['training', 'Edukacija'],
  ['marketing', 'Marketing'],
  ['bank-fees', 'Bankovne naknade'],
  ['fines', 'Kazne'],
  ['related-party-default-interest', 'Zatezne kamate povezanim osobama'],
  ['other-costs', 'Ostali troškovi'],
  ['vat', 'PDV'],
  ['corporate-income-tax', 'Porez na dobit'],
  ['payroll-contributions', 'Doprinosi na plaću'],
  ['payroll-tax', 'Porez na plaću'],
  ['dividend-tax', 'Porez na dividendu'],
  ['local-fees', 'Lokalne naknade'],
  ['late-payment-interest', 'Zatezne kamate'],
  ['salary-net', 'Neto plaća'],
  ['dividend', 'Dividenda'],
  ['rent-owner', 'Najamnina vlasniku'],
  ['benefits-from-company-costs', 'Koristi od troškova tvrtke'],
  ['owner-loan-out', 'Zajam vlasniku'],
  ['owner-loan-repaid', 'Vlasnik vraća zajam'],
  ['loan-received', 'Primljeni zajam'],
  ['loan-repayment', 'Otplata zajma'],
  ['reimbursement-to-owner', 'Povrat troškova vlasniku'],
  ['reimbursement-from-owner', 'Povrat troškova od vlasnika'],
  ['internal-transfer', 'Interni prijenos'],
  ['share-capital', 'Temeljni kapital'],
])

/**
 * What a category or family is called while the file gives it no label. In Croatian it is Kuna's name for one new books start with, and
 * otherwise its slug in words.
 */
export function unlabelledName(slug: string, saidIn: Language = language): string {
  return (saidIn === 'hr' ? SEEDED_NAMES.get(slug) : undefined) ?? slugInWords(slug)
}
