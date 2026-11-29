import { DEFAULT_FILE_PATH, filePathProblem } from './invoiceFiling'
import { DEFAULT_MAIL_BODY, DEFAULT_MAIL_SUBJECT, mailTemplateProblem } from './invoiceMail'
import { DEFAULT_NUMBER_PATTERN, numberPatternProblem } from './invoiceNumber'
import type { PatternProblem } from './templateTokens'

/** The invoice terms written as a pattern with words in braces, which invoicing fills in or files by. */
export type InvoicePatternTerm = 'numberPattern' | 'filePath' | 'mailSubject' | 'mailBody'

/** Each pattern term as invoicing uses it while the settings leave it unchanged. */
export const DEFAULT_INVOICE_PATTERNS: Readonly<Record<InvoicePatternTerm, string>> = {
  numberPattern: DEFAULT_NUMBER_PATTERN,
  filePath: DEFAULT_FILE_PATH,
  mailSubject: DEFAULT_MAIL_SUBJECT,
  mailBody: DEFAULT_MAIL_BODY,
}

/** Why invoicing cannot fill in or file by a pattern term, as Settings checks the terms. */
export type InvoicePatternProblem = PatternProblem

/** What is wrong with a pattern term, or null when invoicing can fill it in. */
export function invoicePatternProblem(term: InvoicePatternTerm, pattern: string): InvoicePatternProblem | null {
  switch (term) {
    case 'numberPattern':
      return numberPatternProblem(pattern)
    case 'filePath':
      return filePathProblem(pattern)
    case 'mailSubject':
    case 'mailBody':
      return mailTemplateProblem(pattern)
  }
}
