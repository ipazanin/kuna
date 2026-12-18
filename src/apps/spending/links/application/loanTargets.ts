import { addExtraPayment, addMovement, changeMovement, deleteMovement } from '../../../loans/facts'
import type { ExtraPaymentEffect, ExtraPaymentTarget, InformalLoanTarget, InstalmentTarget, MovementKind, MovementTarget } from '../domain/linkTarget'
import type { RowLink } from '../../workbook/domain/rowLink'
import type { ShownTarget } from './linkTargets'
import type { AddedInApp, WrittenInApp } from './linkWithRecord'
import type { CivilDate } from '../../../../shared/calendar/civilDate'
import type { Money } from '../../../../shared/money/money'

/** What a row adds to an informal loan in Loans. */
export interface NewMovement {
  readonly day: CivilDate
  readonly kind: MovementKind
  readonly amount: Money
  readonly note: string
}

/** Adds the movement to the informal loan in Loans, under the title Spending gives the write. Throws with the reason when Loans refuses it. */
export async function addLoansMovement(loan: ShownTarget & InformalLoanTarget, movement: NewMovement, title: string): Promise<AddedInApp<MovementTarget>> {
  const added = await addMovement({ loan: loan.link.key, day: movement.day, kind: movement.kind, amount: movement.amount, note: movement.note }, title)
  return {
    target: {
      kind: 'movement',
      link: added.link,
      loan: loan.link,
      loanName: loan.name,
      counterparty: loan.counterparty,
      direction: loan.direction,
      day: movement.day,
      movement: movement.kind,
      amount: movement.amount,
      to: added.to,
    },
    undo: () => added.undo(),
  }
}

/**
 * Moves the movement onto the informal loan with the day, kind and amount given, under the title Spending gives the write, and
 * gives the movement as it is then. Throws with the reason when Loans no longer has it or refuses it.
 */
export async function changeLoansMovement(movement: ShownTarget & MovementTarget, loan: InformalLoanTarget, change: Omit<NewMovement, 'note'>, title: string): Promise<AddedInApp<MovementTarget>> {
  const changed = await changeMovement(movement.link, { loan: loan.link.key, day: change.day, kind: change.kind, amount: change.amount }, title)
  return {
    target: { ...movement, loan: loan.link, loanName: loan.name, counterparty: loan.counterparty, direction: loan.direction, day: change.day, movement: change.kind, amount: change.amount },
    undo: () => changed.undo(),
  }
}

/** Deletes the movement from Loans, under the title Spending gives the write, with its Undo. Throws with the reason when Loans refuses it. */
export async function deleteLoansMovement(movement: RowLink, title: string): Promise<WrittenInApp> {
  return await deleteMovement(movement, title)
}

/** What a row adds to a bank loan in Loans as principal paid back early. */
export interface NewExtraPayment {
  readonly day: CivilDate
  readonly amount: Money
  readonly effect: ExtraPaymentEffect
}

/** Adds the extra payment to the bank loan whose instalment is given, under the title Spending gives the write. Throws with the reason when Loans refuses it. */
export async function addLoansExtraPayment(instalment: ShownTarget & InstalmentTarget, payment: NewExtraPayment, title: string): Promise<AddedInApp<ExtraPaymentTarget>> {
  const added = await addExtraPayment({ loan: instalment.link.key, day: payment.day, amount: payment.amount, effect: payment.effect }, title)
  return {
    target: { kind: 'extra-payment', link: added.link, loanName: instalment.loanName, day: payment.day, amount: payment.amount, to: added.to },
    undo: () => added.undo(),
  }
}
