import { words } from './words'
import { words as bookWords } from '../../workbook/application/words'
import type { CompanyBookProblem } from '../../workbook/domain/companyBookProblem'
import { capitalised } from '../../../../shared/text/capitalised'
import { withFullStop } from '../../../../shared/text/withFullStop'

/** Why the books do not read an account the accounts tab holds, as the sentence Accounts, the account's page and its edit page say. */
export function unreadInWords(problem: CompanyBookProblem | null): string {
  return problem === null ? words.notRead : withFullStop(capitalised(bookWords.bookProblem(problem)))
}
