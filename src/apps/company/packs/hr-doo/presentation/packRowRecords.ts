import { dayLabel } from '../../../../../shared/calendar/dayLabel'
import { displayNamesOf } from '../../../workbook/domain/displayName'
import type { Transaction, Workbook } from '../../../workbook/domain/workbook'
import type { PackRowRecord } from '../../packContribution'
import { hrDooWorkbook } from '../domain/hrDooPart'
import { ownerRecordsOfRow } from '../domain/ownerBankRows'
import type { OwnerRowRecord } from '../domain/ownerBankRows'
import { tripLinksOfRow } from '../domain/trips/tripBankRows'
import { advanceName } from './advanceName'
import { advanceLink, loanLink } from './ownerLinks'
import { tripLink } from './trips/tripLinks'
import { words as tripWords } from './trips/words'
import { words } from './words'

function ownerRowRecord(record: OwnerRowRecord, booked: Workbook): PackRowRecord {
  if (record.kind === 'reimbursed') {
    return { label: words.ownerRows.reimbursed, name: advanceName(record.advance, displayNamesOf(booked)), to: advanceLink(record.advance), amount: record.amount }
  }
  return { label: words.ownerRows[record.kind], name: words.loanPage.named(dayLabel(record.loan.lentOn)), to: loanLink(record.loan.row), amount: record.amount }
}

/** The travel orders a bank row pays, then the loans to the owner it lends or repays and the costs of the owner it pays back, each opening its page. */
export function packRowRecords(booked: Workbook, row: Transaction): readonly PackRowRecord[] {
  const books = hrDooWorkbook(booked)
  const trips = tripLinksOfRow(
    books.trips.map((file) => file.trip),
    row,
    books,
  ).map(({ trip, link }) => ({ label: tripWords.bankRows.order, name: `${trip.number}, ${tripWords.bankRows.links[link].toLowerCase()}`, to: tripLink(trip.id) }))
  return [...trips, ...ownerRecordsOfRow(books, row).map((record) => ownerRowRecord(record, booked))]
}
