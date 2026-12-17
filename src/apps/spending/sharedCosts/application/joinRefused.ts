import type { JoinRefusal } from '../domain/sharedCostMembers'
import { words } from '../domain/words'

/** A write that would put a part in a shared cost it cannot join, with why. */
export class JoinRefused extends Error {
  readonly refusal: JoinRefusal

  constructor(refusal: JoinRefusal) {
    super(refusal === 'move' ? words.moveStaysWhole : words.linkedPart)
    this.name = 'JoinRefused'
    this.refusal = refusal
  }
}
