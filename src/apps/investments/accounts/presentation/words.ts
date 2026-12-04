import { language } from '../../../../shared/text/language'
import type { Translation } from '../../../../shared/text/translation'

// Croatian addresses the reader as vi, written lowercase inside a sentence. An account at a broker is račun, a holding pozicija.

export const en = {
  page: {
    title: 'Account',
    kind: 'Account at a broker',
    allAccounts: 'All accounts',
    missing: 'No account by this address. It may have been deleted.',
    edit: 'Edit',
    value: 'Value',
    partial: 'Without what has no price yet',
    details: 'Details',
    rowsFrom: 'Rows come in',
    note: 'Note',
    holdings: 'Holdings',
    noPrice: 'No price',
    noHoldings: 'It holds no units now.',
    cash: 'Cash',
    noTransactions: 'No transaction names this account yet.',
  },
}

export const hr: Translation<typeof en> = {
  page: {
    title: 'Račun',
    kind: 'Račun kod brokera',
    allAccounts: 'Svi računi',
    missing: 'Na ovoj adresi nema računa. Možda je obrisan.',
    edit: 'Uredi',
    value: 'Vrijednost',
    partial: 'Bez onoga što još nema cijenu',
    details: 'Pojedinosti',
    rowsFrom: 'Retci stižu',
    note: 'Napomena',
    holdings: 'Pozicije',
    noPrice: 'Nema cijene',
    noHoldings: 'Sada ne drži nijednu jedinicu.',
    cash: 'Novac',
    noTransactions: 'Još nijedna transakcija ne navodi ovaj račun.',
  },
}

export const words = language === 'hr' ? hr : en
