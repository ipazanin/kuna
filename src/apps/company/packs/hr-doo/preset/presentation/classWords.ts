import type { CivilDate } from '../../../../../../shared/calendar/civilDate'
import { formatMoney } from '../../../../../../shared/money/moneyFormat'
import { percentText } from '../../../../../../shared/money/percent'
import { language } from '../../../../../../shared/text/language'
import { listInWords } from '../../../../../../shared/text/listInWords'
import type { CroatianForms, EnglishForms, Translation } from '../../../../../../shared/text/translation'
import { OWNER_SHARE_ROLES } from '../../../../owner-share/domain/ownerShare'
import { RECEIVABLE_ROLES } from '../../../../receivables/domain/invoiceMatching'
import { PACK_ROLES, paymentOfTaxFreeRole } from '../../domain/packRoles'
import { RULESET_FIRST_DAY, ruleValue } from '../../ruleset/ruleset'
import { TAX_FREE_CLASS } from '../domain/taxClasses'
import type { TaxClass } from '../domain/taxClasses'

// A tax-free payment keeps its key as the ruleset's caps table names it, such as results-bonus.
// Croatian calls a class porezni tretman, since porezni razred reads as an income tax bracket.
// The caption quotes a class name after under or pod, so the name keeps the form the editor offers it in.

export const en = {
  /** The name of each class in the categories editor, with the shares in force on the day. */
  classes: {
    revenue: 'Sales revenue',
    clientRefund: 'A refund of sales',
    grant: 'A grant, income as it is used',
    otherIncome: 'Other income',
    interestIncome: 'Interest, financial income',
    deductibleCost: 'A cost the profit tax allows',
    representation: (share: string) => `Representation: ${share} added back to the profit tax base, no VAT back`,
    personalTransport: (share: string, vatShare: string) => `Personal car costs: ${share} added back, ${vatShare} of the VAT back`,
    vehicleInsuranceInterestTaxAndFees: 'Car insurance, loan interest, vehicle tax and registration fees: allowed, no VAT',
    nonDeductible: 'Fines, private costs and default interest between related parties: all added back',
    donation: (share: string) => `Donations for the public good in Croatia: allowed up to ${share} of revenue, the rest added back`,
    listedSponsorship: (decreasesBase: boolean) =>
      decreasesBase ? 'Sponsorships to recipients on a ministry list: allowed, and taken off the base a second time' : 'Sponsorships to recipients on a ministry list: allowed as a cost',
    capitalPurchase: (threshold: string) => `An asset above ${threshold}, depreciated`,
    corporateIncomeTax: 'Profit tax paid or refunded, not a cost',
    vatSettlement: 'VAT paid or refunded, not a cost',
    profitDistribution: 'A profit payout or its tax, not a cost',
    salary: "An employee's net salary",
    taxFree: (payment: string) => `Tax-free payment: ${payment}`,
    ownerRent: 'Rent paid to the owner',
    ownerBenefit: "The owner's private share of company costs",
    ownerLoanOut: 'A loan to the owner',
    ownerLoanRepaid: 'The owner repaying a loan',
    outsideProfit: 'Outside profit: transfers, bank loans and capital',
  },
  countsAs: (name: string) => `Kuna counts this under "${name}".`,
  ruleLink: 'Rule on Tax rules',
  /** The lines of the categories that do not count one way yet. Names and treatments come as the screens show them. */
  toSort: {
    unclassedLabel: 'No tax class yet',
    unclassed: (names: readonly string[]): EnglishForms => ({
      one: `${listInWords(names)}. Pick one for it on the Categories card.`,
      other: `${listInWords(names)}. Pick one for each on the Categories card.`,
    }),
    classes: (classes: readonly string[]) => `It carries ${listInWords(classes.map((name) => `"${name}"`))}. Kuna counts a category one way, so keep one on the Categories card.`,
    vat: (taxClass: string, treatments: readonly string[], vat: string) =>
      `It carries "${taxClass}", which takes ${listInWords(treatments, 'or')}, and its VAT reads ${vat}. Change one of them on the Categories card.`,
    bucket: (taxClass: string, buckets: readonly string[], bucket: string) =>
      `It carries "${taxClass}", which sits in ${listInWords(buckets, 'or')}, and the category sits in ${bucket}. Change one of them on the Categories card.`,
    newerClass: (carried: string, newer: string) => `It carries "${carried}", and new books give it "${newer}". Pick that one on the Categories card.`,
    newerRoles: (roles: readonly string[]) =>
      `New books also give it ${listInWords(roles.map((role) => `"${role}"`))}, which puts its costs on the profit and loss line the accountant uses. Add it on the Categories card.`,
    missing: (taxClass: string | null, rules: number): EnglishForms => {
      const start = taxClass === null ? 'New books start with this category' : `New books start with this category as "${taxClass}"`
      return {
        one: `${start}, and with ${rules} rule that files into it. Add puts both in.`,
        other: rules === 0 ? `${start}. Add puts it in.` : `${start}, and with ${rules} rules that file into it. Add puts them all in.`,
      }
    },
  },
}

export const hr: Translation<typeof en> = {
  classes: {
    revenue: 'Prihod od prodaje',
    clientRefund: 'Povrat prodaje',
    grant: 'Potpora, u prihod kako se koristi',
    otherIncome: 'Ostali prihodi',
    interestIncome: 'Kamate, financijski prihod',
    deductibleCost: 'Trošak koji porez na dobit priznaje',
    representation: (share) => `Reprezentacija: ${share} se dodaje poreznoj osnovici, bez odbitka PDV-a`,
    personalTransport: (share, vatShare) => `Troškovi osobnog automobila: ${share} se dodaje osnovici, odbija se ${vatShare} PDV-a`,
    vehicleInsuranceInterestTaxAndFees: 'Osiguranje, kamate, porez na vozila i registracijske naknade za automobil: priznati, bez PDV-a',
    nonDeductible: 'Kazne, privatni troškovi i zatezne kamate povezanim osobama: sve se dodaje osnovici',
    donation: (share) => `Donacije za opće dobro u Hrvatskoj: priznaju se do ${share} prihoda, višak se dodaje osnovici`,
    listedSponsorship: (decreasesBase) =>
      decreasesBase ? 'Sponzorstva primateljima s popisa ministarstva: priznaju se i dodatno umanjuju osnovicu' : 'Sponzorstva primateljima s popisa ministarstva: priznaju se kao trošak',
    capitalPurchase: (threshold) => `Imovina iznad ${threshold}, amortizira se`,
    corporateIncomeTax: 'Plaćeni ili vraćeni porez na dobit, nije trošak',
    vatSettlement: 'Plaćeni ili vraćeni PDV, nije trošak',
    profitDistribution: 'Isplata dobiti ili porez na nju, nije trošak',
    salary: 'Neto plaća zaposlenika',
    taxFree: (payment) => `Neoporezivi primitak: ${payment}`,
    ownerRent: 'Najamnina plaćena vlasniku',
    ownerBenefit: 'Vlasnikov privatni dio troškova tvrtke',
    ownerLoanOut: 'Zajam vlasniku',
    ownerLoanRepaid: 'Vlasnik vraća zajam',
    outsideProfit: 'Izvan dobiti: prijenosi, bankovni zajmovi i kapital',
  },
  countsAs: (name) => `Kuna ovo broji pod „${name}”.`,
  ruleLink: 'Pravilo u Poreznim pravilima',
  toSort: {
    unclassedLabel: 'Još bez poreznog tretmana',
    unclassed: (names): CroatianForms => ({
      one: `${listInWords(names)}. Odaberite ga na kartici Kategorije.`,
      few: `${listInWords(names)}. Odaberite ga za svaku na kartici Kategorije.`,
      other: `${listInWords(names)}. Odaberite ga za svaku na kartici Kategorije.`,
    }),
    classes: (classes) => `Ima ${listInWords(classes.map((name) => `„${name}”`))}. Kuna kategoriju broji na jedan način, pa zadržite jedan na kartici Kategorije.`,
    vat: (taxClass, treatments, vat) => `Ima porezni tretman „${taxClass}”, koji uzima ${listInWords(treatments, 'or')}, a PDV glasi ${vat}. Promijenite jedno od toga na kartici Kategorije.`,
    bucket: (taxClass, buckets, bucket) =>
      `Ima porezni tretman „${taxClass}”, koji ide u skupinu ${listInWords(buckets, 'or')}, a kategorija je u skupini ${bucket}. Promijenite jedno od toga na kartici Kategorije.`,
    newerClass: (carried, newer) => `Ima porezni tretman „${carried}”, a nova datoteka ovoj kategoriji daje „${newer}”. Odaberite taj tretman na kartici Kategorije.`,
    newerRoles: (roles) =>
      `Nova datoteka ovoj kategoriji daje i ${listInWords(roles.map((role) => `„${role}”`))}, pa njezini troškovi idu u redak računa dobiti i gubitka koji koristi računovođa. Dodajte to na kartici Kategorije.`,
    missing: (taxClass, rules): CroatianForms => {
      const start = taxClass === null ? 'Nova datoteka počinje s ovom kategorijom' : `Nova datoteka počinje s ovom kategorijom, s poreznim tretmanom „${taxClass}”`
      return {
        one: `${start} i s ${rules} pravilom koje razvrstava u nju. „Dodaj” unosi oboje.`,
        few: `${start} i s ${rules} pravila koja razvrstavaju u nju. „Dodaj” unosi sve.`,
        other: rules === 0 ? `${start}. „Dodaj” je unosi.` : `${start} i s ${rules} pravila koja razvrstavaju u nju. „Dodaj” unosi sve.`,
      }
    },
  },
}

export const words = language === 'hr' ? hr : en

/** A class's name as the editor offers it, for the role that carries it, with the law's shares in force on the day. A day before the ruleset starts reads its first day. */
export function classNameOf(taxClass: TaxClass, role: string, day: CivilDate): string {
  const on = day < RULESET_FIRST_DAY ? RULESET_FIRST_DAY : day
  const names = words.classes
  const addBackShare = (): string => percentText(ruleValue(taxClass.addBack!, on).value.addBackShare.basisPoints)
  switch (taxClass.id) {
    case PACK_ROLES.revenue:
      return names.revenue
    case RECEIVABLE_ROLES.clientRefund:
      return names.clientRefund
    case PACK_ROLES.grant:
      return names.grant
    case PACK_ROLES.otherIncome:
      return names.otherIncome
    case PACK_ROLES.interestIncome:
      return names.interestIncome
    case PACK_ROLES.deductibleCost:
      return names.deductibleCost
    case PACK_ROLES.representation:
      return names.representation(addBackShare())
    case PACK_ROLES.personalTransport:
      return names.personalTransport(addBackShare(), percentText(ruleValue('hr.vat.input-deduction', on).value.personalCarDeductibleShare.basisPoints))
    case PACK_ROLES.vehicleInsuranceInterestTaxAndFees:
      return names.vehicleInsuranceInterestTaxAndFees
    case PACK_ROLES.nonDeductible:
      return names.nonDeductible
    case PACK_ROLES.donation:
      return names.donation(percentText(ruleValue('hr.cit.donation-cap', on).value.capShareOfRevenue.basisPoints))
    case PACK_ROLES.listedSponsorship:
      return names.listedSponsorship(ruleValue('hr.cit.sponsorship-decrease', on).value.available.holds)
    case PACK_ROLES.capitalPurchase:
      return names.capitalPurchase(formatMoney(ruleValue('hr.cit.asset-threshold', on).value.unitCostAbove.cents))
    case PACK_ROLES.corporateIncomeTax:
      return names.corporateIncomeTax
    case PACK_ROLES.vatSettlement:
      return names.vatSettlement
    case PACK_ROLES.profitDistribution:
      return names.profitDistribution
    case PACK_ROLES.salary:
      return names.salary
    case TAX_FREE_CLASS:
      return names.taxFree(paymentOfTaxFreeRole(role))
    case PACK_ROLES.ownerRent:
      return names.ownerRent
    case OWNER_SHARE_ROLES.ownerBenefit:
      return names.ownerBenefit
    case PACK_ROLES.ownerLoanOut:
      return names.ownerLoanOut
    case PACK_ROLES.ownerLoanRepaid:
      return names.ownerLoanRepaid
    case PACK_ROLES.outsideProfit:
      return names.outsideProfit
  }
}
