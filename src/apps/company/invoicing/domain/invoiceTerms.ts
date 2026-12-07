import { DEFAULT_FILE_PATH, filePathProblem } from './invoiceFiling'
import { DEFAULT_MAIL_BODY, DEFAULT_MAIL_SUBJECT, mailTemplateProblem } from './invoiceMail'
import { DEFAULT_NUMBER_PATTERN, numberPatternProblem } from './invoiceNumber'
import type { PatternProblem } from './templateTokens'

/**
 * What an invoice the app makes says about your company, and where it is filed and mailed from.
 * Blank text is left off the invoice. The number pattern, file path, mail texts and VAT note have
 * defaults, the invoice generator's own.
 */
export interface InvoicingTerms {
  /** Your company's name as the invoice prints it. */
  readonly name: string
  readonly address: string
  readonly country: string
  /** The company's OIB, eleven digits, which the invoice prints as its VAT ID. */
  readonly oib: string
  readonly phone: string
  readonly mail: string
  /** Normalised. The account the client pays into. */
  readonly iban: string
  readonly swift: string
  /** The bank the IBAN is with, for the footer. */
  readonly bank: string
  readonly courtRegister: string
  /** As printed, such as EUR 2,500.00 (fully paid-up). */
  readonly shareCapital: string
  /** Where the invoice is issued, printed before its date. */
  readonly place: string
  /** The issuing time the invoice prints, such as 17:00h. */
  readonly issueTime: string
  /** Who prepares and signs the invoice. */
  readonly signatory: string
  /** The signatory's role, such as director. */
  readonly signatoryTitle: string
  readonly numberPattern: string
  /** The Drive folder picked to file invoices under. Blank until one is picked. */
  readonly folderId: string
  readonly filePath: string
  readonly mailSubject: string
  readonly mailBody: string
  /** The note a reverse-charge invoice prints under its totals. */
  readonly reverseChargeNote: string
}

export type InvoicingField = keyof InvoicingTerms

/** The company's VAT ID, which a Croatian company writes as HR and its OIB. Blank while the OIB is. */
export function companyVatId(terms: Pick<InvoicingTerms, 'oib'>): string {
  return terms.oib === '' ? '' : `HR${terms.oib}`
}

export const DEFAULT_REVERSE_CHARGE_NOTE = 'Not subject to VAT in accordance with Article 17 of the Croatian VAT Law - reverse charge'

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
