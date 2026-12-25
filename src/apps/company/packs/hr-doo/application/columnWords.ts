import { language } from '../../../../../shared/text/language'
import type { Translation } from '../../../../../shared/text/translation'

export const en = {
  grantColumns: {
    /** A release among the choices, by the id the tab stores. */
    releases: { 'fixed-then-assets': 'fixed-then-assets', 'straight-line': 'straight-line' },
  },
  yearEndColumns: {
    /** A statement among the choices, by the id the tab stores. */
    statements: { pl: 'pl', balance: 'balance', tax: 'tax', distribution: 'distribution', grant: 'grant', konto: 'konto' },
  },
}

export const hr: Translation<typeof en> = {
  grantColumns: {
    releases: { 'fixed-then-assets': 'Fiksni dio odmah, varijabilni uz amortizaciju', 'straight-line': 'Ravnomjerno kroz razdoblje potpore' },
  },
  yearEndColumns: {
    statements: {
      pl: 'Račun dobiti i gubitka',
      balance: 'Bilanca',
      tax: 'Porez na dobit (PD)',
      distribution: 'Raspodjela dobiti',
      grant: 'Potpore',
      konto: 'Konto',
    },
  },
}

export const words = language === 'hr' ? hr : en
