import type { OutsideService } from '../../../shared/app/outsideServices'

/** The statement mail reader as the page holds it. */
export interface StatementMailStanding {
  readonly on: boolean
  readonly senderNamed: boolean
  /** ISO time of the last sync that read the mail, or null before one. */
  readonly readAt: string | null
  readonly stopped: boolean
}

/** The bank's statement mail, which Company reads through Gmail. */
export function statementMailServices(reader: StatementMailStanding): readonly OutsideService[] {
  return [
    {
      id: 'statement-mail',
      name: 'Statement mail',
      kind: 'mail-reader',
      state: !reader.on ? 'off' : !reader.senderNamed ? 'not-set-up' : reader.stopped ? 'last-run-failed' : 'ready',
      keyKept: null,
      keyTest: null,
      keyTestedAt: null,
      lastAnswered: reader.readAt,
      endsOn: null,
      requestsToday: null,
      dailyLimit: null,
      detail: '',
    },
  ]
}
