import { bankSyncSetUp } from '../workbook/domain/spendingSettings'
import type { LinkedBook } from '../bankSync/domain/bankLinks'
import { endingLinks } from '../../../shared/bank-sync/domain/bankLinkDays'
import type { OutsideService } from '../../../shared/app/outsideServices'
import type { CivilDate } from '../../../shared/calendar/civilDate'

/** Enable Banking, which Spending's bank sync goes through, and each bank linked through it. */
export function bankSyncServices(book: LinkedBook, keyKept: boolean, day: CivilDate): readonly OutsideService[] {
  const setUp = bankSyncSetUp(book.settings)
  const ending = endingLinks(book.bankLinks, day)
  const application: OutsideService = {
    id: 'enable-banking',
    name: 'Enable Banking',
    kind: 'bank-sync',
    state: !setUp ? 'not-set-up' : keyKept ? 'ready' : 'no-key',
    keyKept: setUp ? keyKept : null,
    lastAnswered: null,
    endsOn: null,
    requestsToday: null,
    dailyLimit: null,
    detail: '',
  }
  if (!setUp) return [application]
  const links = book.bankLinks.map((link): OutsideService => {
    const end = ending.find((candidate) => candidate.link.id === link.id)
    return {
      id: link.id,
      name: link.bank,
      kind: 'bank-link',
      state: end?.ended === true ? 'link-ended' : !keyKept ? 'no-key' : end !== undefined ? 'link-ending' : 'ready',
      keyKept,
      lastAnswered: link.fetchedAt === null ? null : new Date(link.fetchedAt).toISOString(),
      endsOn: link.endsOn,
      requestsToday: null,
      dailyLimit: null,
      detail: `${link.usage} login`,
    }
  })
  return [application, ...links]
}
