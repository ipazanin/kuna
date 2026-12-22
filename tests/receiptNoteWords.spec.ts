import { afterEach, describe, expect, it } from 'vitest'

import type { ReceiptNote } from '../src/apps/spending/receipts/domain/receiptDraft'
import type { Language } from '../src/shared/text/language'
import { moneyFromAmount } from '../src/shared/money/money'
import { civil } from './fixtures/ledger'
import { pinLanguage, unpinLanguage } from './support/pinnedLanguage'

interface NoteRow {
  readonly note: ReceiptNote
  readonly en: string
  readonly hr: string
}

const NOTES: Readonly<Record<ReceiptNote['kind'], NoteRow>> = {
  'merchant-oib': { note: { kind: 'merchant-oib' }, en: "The merchant's OIB check digit is wrong", hr: 'Kontrolna znamenka OIB-a trgovca nije ispravna' },
  'buyer-oib': { note: { kind: 'buyer-oib' }, en: "The buyer's OIB check digit is wrong", hr: 'Kontrolna znamenka OIB-a kupca nije ispravna' },
  'no-total': { note: { kind: 'no-total' }, en: 'The read gave no total above zero', hr: 'Čitanje nije dalo ukupan iznos veći od nule' },
  'no-date': { note: { kind: 'no-date' }, en: 'The read gave no date', hr: 'Čitanje nije dalo datum' },
  'no-amount': { note: { kind: 'no-amount', line: 'Bread' }, en: 'Bread has no amount, so it is left out', hr: 'Bread nema iznos, pa je izostavljena' },
  'discount-above-zero': {
    note: { kind: 'discount-above-zero', line: 'Loyalty discount' },
    en: 'Loyalty discount is a discount, but its amount reads as a cost',
    hr: 'Loyalty discount je popust, ali se iznos čita kao trošak',
  },
  'line-off': {
    note: { kind: 'line-off', line: 'Milk', worked: moneyFromAmount(2.58), printed: moneyFromAmount(2.85) },
    en: 'Milk: quantity times price gives €2.58, the line says €2.85',
    hr: 'Milk: količina puta cijena daje 2,58 €, a na stavci piše 2,85 €',
  },
  'qr-total': {
    note: { kind: 'qr-total', total: moneyFromAmount(14.2) },
    en: 'The QR code says €14.20, the read says otherwise. The QR total is used.',
    hr: 'QR kod kaže 14,20 €, a čitanje drukčije. Koristi se iznos iz QR koda.',
  },
  'lines-off': {
    note: { kind: 'lines-off', lines: moneyFromAmount(13.9), total: moneyFromAmount(14.2) },
    en: 'The lines add up to €13.90, the receipt says €14.20',
    hr: 'Stavke daju 13,90 €, a na računu piše 14,20 €',
  },
  'vat-off': {
    note: { kind: 'vat-off', table: moneyFromAmount(2.8), total: moneyFromAmount(2.84) },
    en: 'The VAT table gives €2.80, the receipt says €2.84',
    hr: 'Tablica PDV-a daje 2,80 €, a na računu piše 2,84 €',
  },
  'time-unread': { note: { kind: 'time-unread', read: '25:61' }, en: 'The read gave the time as 25:61, which is left out', hr: 'Čitanje navodi vrijeme 25:61, koje je izostavljeno' },
  'qr-issued': {
    note: { kind: 'qr-issued', issuedOn: civil('2026-03-14'), issuedTime: '18:42' },
    en: "The QR code says 14 Mar 2026 at 18:42, the read says otherwise. The QR's is used.",
    hr: 'QR kod kaže 14. 3. 2026. u 18:42, a čitanje drukčije. Koristi se onaj iz QR koda.',
  },
  unreadable: { note: { kind: 'unreadable', part: 'the total' }, en: 'Could not read: the total', hr: 'Nije pročitano: the total' },
}

async function receiptWordsIn(language: Language): Promise<typeof import('../src/apps/spending/receipts/application/words')> {
  await pinLanguage(language)
  return import('../src/apps/spending/receipts/application/words')
}

afterEach(() => {
  unpinLanguage()
})

describe('receiptNoteInWords', () => {
  it.each(Object.values(NOTES))('says a $note.kind note in English', async ({ note, en }) => {
    const { receiptNoteInWords, en: said } = await receiptWordsIn('en')

    expect(receiptNoteInWords(note, said)).toBe(en)
  })

  it.each(Object.values(NOTES))('says a $note.kind note in Croatian', async ({ note, hr }) => {
    const { receiptNoteInWords, hr: said } = await receiptWordsIn('hr')

    expect(receiptNoteInWords(note, said)).toBe(hr)
  })
})
