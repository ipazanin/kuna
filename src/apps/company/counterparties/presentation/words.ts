import { language } from '../../../../shared/text/language'
import type { Translation } from '../../../../shared/text/translation'

// Croatian addresses the reader as vi, written lowercase inside a sentence. A counterparty is partner and a ledger row stavka.

export const en = {
  page: {
    counterparty: 'Counterparty',
    allTransactions: 'All transactions',
    moneyIn: 'Money in',
    moneyOut: 'Money out',
    details: 'Details',
    iban: 'IBAN',
    rowCount: 'Rows',
    first: 'First row',
    newest: 'Newest row',
    byMonth: 'In and out by month',
    month: 'Month',
    newestFirst: 'Newest first.',
    byCategory: 'By category',
    byCategorySubtitle: 'What its rows came to under each category, each opening its page.',
    rows: 'Rows',
    missing: 'No such counterparty',
    missingHelp: 'No row in the books names it. Transactions lists every row.',
  },
}

export const hr: Translation<typeof en> = {
  page: {
    counterparty: 'Partner',
    allTransactions: 'Sve transakcije',
    moneyIn: 'Uplate',
    moneyOut: 'Isplate',
    details: 'Pojedinosti',
    iban: 'IBAN',
    rowCount: 'Stavke',
    first: 'Prva stavka',
    newest: 'Zadnja stavka',
    byMonth: 'Uplate i isplate po mjesecima',
    month: 'Mjesec',
    newestFirst: 'Najnoviji prvo.',
    byCategory: 'Po kategorijama',
    byCategorySubtitle: 'Koliko su njegove stavke iznosile u svakoj kategoriji. Svaka otvara svoju stranicu.',
    rows: 'Stavke',
    missing: 'Nema takvog partnera',
    missingHelp: 'Nijedna stavka u knjigama ga ne navodi. Transakcije navode svaku stavku.',
  },
}

export const words = language === 'hr' ? hr : en
