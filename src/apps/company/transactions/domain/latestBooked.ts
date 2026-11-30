import type { Transaction } from '../../workbook/domain/workbook'

/** The newest rows as the bank booked them, by booking order across accounts, newest first. A split or shared row stays whole. */
export function latestBooked(booked: readonly Transaction[], count: number): Transaction[] {
  return [...booked].sort((first, second) => second.sequence - first.sequence).slice(0, count)
}
