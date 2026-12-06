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
