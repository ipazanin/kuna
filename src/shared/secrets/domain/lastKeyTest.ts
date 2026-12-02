import { isChangeTime } from './secretsFile'

/** What a Test of a kept key said: the service took it, refused it, or the Test could not tell, as when offline. */
export type KeyTestOutcome = 'works' | 'refused' | 'failed'

/** The last Test of the key kept for a secret, with when it ran. It holds nothing of the key. */
export interface LastKeyTest {
  readonly outcome: KeyTestOutcome
  /** ISO timestamp in UTC, as `Date.toISOString` writes it. */
  readonly testedAt: string
}

const OUTCOMES: readonly unknown[] = ['works', 'refused', 'failed'] satisfies KeyTestOutcome[]

/** The last Test that parsed text holds, or null for text in another shape. */
export function lastKeyTestOf(parsed: unknown): LastKeyTest | null {
  const { outcome, testedAt } = (parsed ?? {}) as { outcome?: unknown; testedAt?: unknown }
  return OUTCOMES.includes(outcome) && typeof testedAt === 'string' && isChangeTime(testedAt) ? { outcome: outcome as KeyTestOutcome, testedAt } : null
}
