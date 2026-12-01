import type { Translation } from '../../../../shared/text/translation'

/** The words an imported record's note starts with, in the person's language. */
export interface RecordNotes {
  readonly bookedNet: string
  readonly stockYieldIncome: string
  readonly referralCredit: string
  readonly debitInterest: string
  readonly againstSign: (type: string) => string
  readonly withheldRefund: string
  readonly withheldLowered: string
  readonly reversesDividend: string
  readonly reversesPayment: string
}

// Croatian addresses the reader as vi, written lowercase inside a sentence. The app is Ulaganja.
// These words are written into the notes of imported records, which then stay as they were written.

export const ENGLISH_RECORD_NOTES: RecordNotes = {
  bookedNet: 'Booked net of the tax withheld at source',
  stockYieldIncome: 'Stock yield income',
  referralCredit: 'Referral credit',
  debitInterest: 'Debit interest',
  againstSign: (type) => `A ${type} row signed against its type`,
  withheldRefund: 'Refund of tax withheld at source',
  withheldLowered: 'Tax withheld lowered by a refund',
  reversesDividend: 'Reverses a dividend',
  reversesPayment: 'Reverses an earlier payment',
}

export const CROATIAN_RECORD_NOTES: Translation<RecordNotes> = {
  bookedNet: 'Knjiženo umanjeno za porez obustavljen na izvoru',
  stockYieldIncome: 'Prihod od posudbe dionica',
  referralCredit: 'Nagrada za preporuku',
  debitInterest: 'Dugovna kamata',
  againstSign: (type) => `Redak ${type} s predznakom suprotnim njegovoj vrsti`,
  withheldRefund: 'Povrat poreza obustavljenog na izvoru',
  withheldLowered: 'Obustavljeni porez umanjen za povrat',
  reversesDividend: 'Poništava dividendu',
  reversesPayment: 'Poništava raniju isplatu',
}
