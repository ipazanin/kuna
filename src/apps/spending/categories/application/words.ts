import type { CategoryKind } from '../../workbook/domain/category'
import { language } from '../../../../shared/text/language'
import type { Translation } from '../../../../shared/text/translation'

// Croatian addresses the reader as vi, written lowercase inside a sentence.

export const en = {
  /** What money in a category of each kind counts as, where a card names the kind. */
  kinds: {
    spending: 'Spending',
    income: 'Income',
    transfer: 'Between my accounts',
    saving: 'Saved to investments',
    company: 'For the company',
    repayment: 'Loan principal',
    'informal-loan': 'Loans to and from people',
    asset: 'Bought assets',
    'shared-cost': 'In a shared cost',
  } satisfies Record<CategoryKind, string>,
}

export const hr: Translation<typeof en> = {
  kinds: {
    spending: 'Potrošnja',
    income: 'Prihodi',
    transfer: 'Između mojih računa',
    saving: 'Prijenos u ulaganja',
    company: 'Za tvrtku',
    repayment: 'Glavnica kredita',
    'informal-loan': 'Posudbe',
    asset: 'Kupljena imovina',
    'shared-cost': 'U zajedničkom trošku',
  },
}

export const words = language === 'hr' ? hr : en
