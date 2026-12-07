import { describe, expect, it } from 'vitest'

import { expectedInvoices } from '../src/apps/company/billingPlan/domain/expectedInvoices'
import { newInvoiceDates } from '../src/apps/company/invoicing/domain/invoiceDates'
import { invoiceProblems } from '../src/apps/company/invoicing/domain/invoiceDocument'
import { pathInWords } from '../src/apps/company/documents/domain/filingPath'
import { DEFAULT_FILE_PATH, filePathProblem, filingPathOf } from '../src/apps/company/invoicing/domain/invoiceFiling'
import { lineProblems, linesOfText, linesTotal, registerLinesProblems, textOfLines } from '../src/apps/company/invoicing/domain/invoiceLine'
import { mergedLine, registerItemOf, startingLines } from '../src/apps/company/invoicing/domain/invoiceLines'
import { invoiceLinesOf, registerInvoiceOf, reexportedInvoice } from '../src/apps/company/invoicing/domain/registerInvoice'
import { invoiceChangeRefusals } from '../src/apps/company/receivables/domain/invoiceGuards'
import { en as receivablesEn } from '../src/apps/company/receivables/application/words'
import { en as invoicingApplicationEn } from '../src/apps/company/invoicing/application/words'
import type { PatternProblem } from '../src/apps/company/invoicing/domain/templateTokens'
import { en as invoicingEn } from '../src/apps/company/invoicing/presentation/words'
import { INVOICE_CODEC, readInvoices } from '../src/apps/company/workbook/domain/invoicesReading'
import { storedFieldsOfValues } from '../src/shared/storage/domain/storedFields'
import type { InvoiceTemplateLine } from '../src/apps/company/invoicing/domain/invoiceTemplate'
import { DEFAULT_MAIL_BODY, filledMail, gmailComposeUrl, mailTemplateProblem, monthInLanguage } from '../src/apps/company/invoicing/domain/invoiceMail'
import { DEFAULT_NUMBER_PATTERN, numberPatternProblem } from '../src/apps/company/invoicing/domain/invoiceNumber'
import { nextYearlyNumber, numberTaken } from '../src/apps/company/documents/domain/yearlyNumber'
import { rawInvoiceMessage } from '../src/apps/company/invoicing/infrastructure/invoiceMessage'
import { DEFAULT_SETTINGS, changedSettings, parseSettings, typedOib } from '../src/apps/company/settings/domain/settings'
import { companyVatId } from '../src/apps/company/invoicing/domain/invoiceTerms'
import { settingsErrorsInWords } from '../src/apps/company/settings/application/words'
import { companyLabelInWords, en as companyEn } from '../src/apps/company/workbook/application/words'
import type { CompanyBookProblem } from '../src/apps/company/workbook/domain/companyBookProblem'
import type { RecordProblem } from '../src/shared/storage/domain/recordsRead'
import { CLIENT_RECORDS, SETTING_RECORDS } from '../src/apps/company/workbook/domain/coreKinds'
import type { Client } from '../src/apps/company/workbook/domain/workbook'
import { NO_CLIENT_INVOICING } from '../src/apps/company/workbook/domain/workbook'
import { clientFieldsWith, clientOfFields, readClients } from '../src/apps/company/workbook/domain/clientsReading'
import { CORE_TABS, recordsOfRows } from '../src/apps/company/workbook/infrastructure/spreadsheetTab'
import { invoiceOf, planRow } from './fixtures/billingPlan'
import { civil, euros } from './fixtures/ledger'
import { recordIdOf } from '../src/shared/storage/domain/recordId'
import { serialFromCivilDate } from '../src/shared/calendar/civilDate'

/** A problem with its label and its reason in English. */
function worded(problem: RecordProblem<CompanyBookProblem>) {
  return { ...problem, label: companyLabelInWords(problem.label), reason: companyEn.bookProblem(problem.reason) }
}

function patternInWords(problem: PatternProblem | null): string | null {
  return problem === null ? null : invoicingApplicationEn.patternProblem(problem)
}

/** An invented register of the same shape as a real one: a first part month, one invoice a month, a bonus month, and one issued early for the next month's work. */
const REGISTER = [
  { number: '1-1-25', issued: '2025-06-30', due: '2025-07-30', from: '2025-06-01', to: '2025-06-30' },
  { number: '2-1-25', issued: '2025-07-31', due: '2025-08-31', from: '2025-07-01', to: '2025-07-31' },
  { number: '3-1-25', issued: '2025-08-31', due: '2025-09-30', from: '2025-08-01', to: '2025-08-31' },
  { number: '4-1-25', issued: '2025-12-20', due: '2026-01-20', from: '2025-12-01', to: '2025-12-31' },
  { number: '1-1-26', issued: '2026-01-20', due: '2026-02-20', from: '2026-01-01', to: '2026-01-31' },
  { number: '2-1-26', issued: '2026-02-19', due: '2026-03-19', from: '2026-02-01', to: '2026-02-28' },
  { number: '3-1-26', issued: '2026-03-31', due: '2026-04-30', from: '2026-03-01', to: '2026-03-31' },
  { number: '4-1-26', issued: '2026-04-26', due: '2026-05-26', from: '2026-04-01', to: '2026-04-30' },
  { number: '5-1-26', issued: '2026-05-31', due: '2026-06-30', from: '2026-05-01', to: '2026-05-31' },
] as const

describe('invoice numbers and dates, as the generator set them', () => {
  it('reproduces the number, due date, delivery period and file of every invoice on a register', () => {
    REGISTER.forEach((row, index) => {
      const before = REGISTER.slice(0, index).map((earlier) => ({ number: earlier.number, issued: civil(earlier.issued) }))
      const dates = newInvoiceDates(civil(row.issued))
      expect(nextYearlyNumber(DEFAULT_NUMBER_PATTERN, civil(row.issued), before)).toBe(row.number)
      expect(dates).toEqual({ due: row.due, periodFrom: row.from, periodTo: row.to })
      expect(pathInWords(filingPathOf(DEFAULT_FILE_PATH, { issued: civil(row.issued), client: 'north', number: row.number }))).toBe(
        `${row.issued.slice(0, 4)}/${row.issued.slice(0, 7)}/${row.issued.slice(0, 7)}-north-invoice.pdf`,
      )
    })
  })

  it('restarts the sequence each year and passes over numbers the pattern does not describe', () => {
    const invoices = [
      { number: '7-1-26', issued: civil('2026-07-31') },
      { number: 'LL-003', issued: civil('2026-08-14') },
      { number: '12-1-25', issued: civil('2025-12-31') },
    ]
    expect(nextYearlyNumber(DEFAULT_NUMBER_PATTERN, civil('2026-10-21'), invoices)).toBe('8-1-26')
    expect(nextYearlyNumber(DEFAULT_NUMBER_PATTERN, civil('2027-01-20'), invoices)).toBe('1-1-27')
    expect(nextYearlyNumber('INV-{yyyy}-{n}', civil('2026-10-21'), [{ number: 'INV-2026-4', issued: civil('2026-03-01') }])).toBe('INV-2026-5')
    expect(nextYearlyNumber('{n}', civil('2027-02-01'), [{ number: '9', issued: civil('2026-11-01') }])).toBe('1')
  })

  it('keeps each number once across clients, and refuses a pattern without the sequence', () => {
    expect(numberTaken(' 7-1-26', [{ number: '7-1-26' }])).toBe(true)
    expect(numberPatternProblem('{n}-1-{yy}')).toBeNull()
    expect(patternInWords(numberPatternProblem(''))).toBe('a pattern such as {n}-1-{yy}')
    expect(patternInWords(numberPatternProblem('INV-{yy}'))).toBe('the pattern needs {n}, the sequence, exactly once')
    expect(patternInWords(numberPatternProblem('{n}-{month}'))).toBe('{month} is not one of {n}, {yy}, {yyyy}')
  })

  it('clamps the due date to the next month’s last day, as addOneMonth does', () => {
    expect(newInvoiceDates(civil('2026-01-31')).due).toBe('2026-02-28')
    expect(newInvoiceDates(civil('2028-01-30')).due).toBe('2028-02-29')
  })
})

describe('the file path', () => {
  it('fills the pattern from the issue date, the client and the number', () => {
    expect(filingPathOf('{yyyy}/{client}/{number}.pdf', { issued: civil('2026-10-21'), client: 'north', number: '10/1/26' })).toEqual({ folders: ['2026', 'north'], fileName: '10-1-26.pdf' })
  })

  it('names a PDF and only the words it fills in', () => {
    expect(filePathProblem(DEFAULT_FILE_PATH)).toBeNull()
    expect(patternInWords(filePathProblem('{yyyy}/invoice.txt'))).toBe('the path ends in a file name such as {yyyy}-{mm}-{client}-invoice.pdf')
    expect(patternInWords(filePathProblem('{yyyy}//x.pdf'))).toBe('a folder name between two slashes is blank')
    expect(patternInWords(filePathProblem('{year}/x.pdf'))).toBe('{year} is not one of {yyyy}, {yy}, {mm}, {client}, {number}')
  })
})

describe('invoice lines', () => {
  const plan = [
    planRow('Monthly Fee', '2026-09-30', 5000, 'north', 'September fee'),
    planRow('Subscription', '2026-09-30', 200, 'north', ''),
    planRow('Monthly Fee', '2026-10-31', 5000, 'north', 'October fee'),
    planRow('Monthly Fee', '2026-11-30', 5000, 'north', 'November fee'),
    planRow('Workshop', '2026-10-15', 900, 'south', 'Workshop'),
  ]

  it('start from the client’s open plan rows up to the end of the issue month', () => {
    const expected = expectedInvoices(plan, [invoiceOf('9-1-26', 5000, '2026-09-25')])
    const lines = startingLines(expected, { slug: 'north', invoicing: NO_CLIENT_INVOICING }, civil('2026-10-21'))
    expect(lines).toEqual([
      { description: 'Subscription', amount: euros(200), items: ['Subscription'] },
      { description: 'October fee', amount: euros(5000), items: ['Monthly Fee'] },
    ])
    expect(linesTotal(lines)).toBe(euros(5200))
    expect(registerItemOf(lines)).toBe('Subscription; October fee')
  })

  it('make one line for the total, named as the client’s last invoice was, summing every plan item of the lines', () => {
    const lines = startingLines(expectedInvoices(plan, []), { slug: 'north', invoicing: NO_CLIENT_INVOICING }, civil('2026-10-21'))
    const invoices = [invoiceOf('1-1-26', 100, '2026-08-31'), { ...invoiceOf('2-1-26', 100, '2026-09-30'), item: 'Services' }, invoiceOf('3-1-26', 100, '2026-10-01', 'south')]

    expect(mergedLine(lines, invoices, 'north')).toEqual({ description: 'Services', amount: euros(10200), items: ['Monthly Fee', 'Subscription'] })
    expect(mergedLine(lines, [], 'north').description).toBe('September fee')
  })
})

describe('invoice lines from a client’s own template', () => {
  const template: readonly InvoiceTemplateLine[] = [
    { text: 'Software development', items: ['Development'] },
    { text: 'Maintenance in {month}', items: ['Hosting', 'Support'] },
  ]
  const client = (mailLanguage = 'en') => ({ slug: 'north', invoicing: { ...NO_CLIENT_INVOICING, mailLanguage, lines: template } })
  const november = [planRow('Development', '2026-11-30', 3000), planRow('Hosting', '2026-11-30', 200), planRow('Support', '2026-11-30', 300), planRow('Travel', '2026-11-30', 120)]

  it('sum the open rows each line names, and put a row no line names on the last line, so the total is what the plan has open', () => {
    const lines = startingLines(expectedInvoices(november, []), client(), civil('2026-11-30'))

    // Maintenance takes Hosting 200 and Support 300, and Travel 120, which no line names.
    expect(lines).toEqual([
      { description: 'Software development', amount: euros(3000), items: ['Development'] },
      { description: 'Maintenance in November 2026', amount: euros(620), items: ['Hosting', 'Support', 'Travel'] },
    ])
    expect(linesTotal(lines)).toBe(euros(3620))
  })

  it('take only what is still open of a row an earlier invoice billed', () => {
    const october = [planRow('Hosting', '2026-10-31', 200), planRow('Support', '2026-10-31', 300)]
    const lines = startingLines(expectedInvoices([...october, ...november.slice(0, 1), november[3]!], [invoiceOf('9-1-26', 500, '2026-10-31')]), client(), civil('2026-11-30'))

    expect(lines.map((line) => [line.description, line.amount])).toEqual([
      ['Software development', euros(3000)],
      ['Maintenance in November 2026', euros(120)],
    ])
  })

  it('leave out a line that sums nothing this month', () => {
    expect(startingLines(expectedInvoices(november.slice(0, 1), []), client(), civil('2026-11-30'))).toEqual([{ description: 'Software development', amount: euros(3000), items: ['Development'] }])
  })

  it('give one line for the whole total when the template has one line, and name the month in the client’s language', () => {
    const oneLine = { slug: 'north', invoicing: { ...NO_CLIENT_INVOICING, mailLanguage: 'hr', lines: [{ text: 'Usluge razvoja softvera za {month}', items: [] }] } }

    expect(startingLines(expectedInvoices(november, []), oneLine, civil('2026-11-30'))).toEqual([
      { description: 'Usluge razvoja softvera za studeni 2026.', amount: euros(3620), items: ['Development', 'Hosting', 'Support', 'Travel'] },
    ])
  })

  it('start with no lines when nothing is open', () => {
    expect(startingLines([], client(), civil('2026-11-30'))).toEqual([])
  })
})

describe('the register row of a made invoice', () => {
  const lines = [
    { description: 'Software development', amount: euros(3000), items: ['Development'] },
    { description: 'Maintenance in November 2026', amount: euros(620), items: ['Hosting', 'Support', 'Travel'] },
    { description: 'Setup, typed by hand', amount: euros(80), items: [] },
  ]
  const made = { number: ' 11-1-26 ', client: 'North', issued: civil('2026-11-30'), due: civil('2026-12-31'), deliveryPeriod: { from: civil('2026-11-01'), to: civil('2026-11-30') }, lines }

  it('keeps what the client read as the item and each line with its amount and the plan items it summed', () => {
    const invoice = registerInvoiceOf(made)

    expect(invoice).toMatchObject({ number: '11-1-26', client: 'north', item: 'Software development; Maintenance in November 2026; Setup, typed by hand', lines, amount: euros(3700) })
    expect(INVOICE_CODEC.fieldsOf(invoice).lines).toBe('Software development | 3000.00 | Development\nMaintenance in November 2026 | 620.00 | Hosting | Support | Travel\nSetup, typed by hand | 80.00')
    expect(INVOICE_CODEC.make(storedFieldsOfValues(INVOICE_CODEC.fieldsOf(invoice)), invoice.id)).toEqual(invoice)
  })

  it('writes no lines cell for a row that keeps no lines', () => {
    const { lines: _kept, ...typed } = registerInvoiceOf(made)

    expect(INVOICE_CODEC.fieldsOf(typed)).not.toHaveProperty('lines')
    expect(INVOICE_CODEC.make(storedFieldsOfValues(INVOICE_CODEC.fieldsOf(typed)), typed.id)).not.toHaveProperty('lines')
  })

  it('changes the item, the amount and the lines of a re-exported invoice, and nothing when none of them changed', () => {
    const before = registerInvoiceOf(made)
    const retyped = registerInvoiceOf({ ...made, lines: [{ description: 'Software services', amount: euros(3700), items: [] }] })

    expect(reexportedInvoice(before, retyped)).toEqual({ ...before, item: 'Software services', lines: retyped.lines })
    expect(reexportedInvoice(before, registerInvoiceOf(made))).toBeNull()
  })

  it('starts a re-export from the lines the invoice went out with, or from one line of its item at its amount', () => {
    const invoice = registerInvoiceOf(made)
    const { lines: _kept, ...typed } = invoice

    expect(invoiceLinesOf(invoice)).toEqual(lines)
    expect(invoiceLinesOf(typed)).toEqual([{ description: invoice.item, amount: euros(3700), items: [] }])
  })
})

describe('the lines cell of the register', () => {
  it.each([
    ['Work | 0.8', euros(0.8)],
    ['Work | 3000.00', euros(3000)],
    ['Work | 3000', euros(3000)],
    ['Work | 1234.5', euros(1234.5)],
  ])('reads %s as euros with a dot for the decimals', (cell, amount) => {
    expect(linesOfText(cell)).toEqual([{ description: 'Work', amount, items: [] }])
  })

  it('reads an amount with a decimal comma or none at all as not above zero', () => {
    expect(lineProblems(linesOfText('Work | 0,8'))).toEqual([{ kind: 'not-above-zero', line: 0 }])
    expect(lineProblems(linesOfText('Work'))).toEqual([{ kind: 'not-above-zero', line: 0 }])
  })

  it('writes what it reads back', () => {
    const text = 'Software development | 3000.00 | Development\nSetup | 80.00'
    expect(textOfLines(linesOfText(text))).toBe(text)
  })

  it('needs a line, a text on each, an amount above zero, and no | or line break in a text or a plan item', () => {
    expect(lineProblems([])).toEqual([{ kind: 'no-lines' }])
    expect(
      lineProblems([
        { description: ' ', amount: euros(0), items: [] },
        { description: 'Work', amount: euros(10), items: ['Hosting | Support'] },
        { description: 'Two\nlines', amount: euros(10), items: [] },
      ]),
    ).toEqual([
      { kind: 'blank-text', line: 0 },
      { kind: 'not-above-zero', line: 0 },
      { kind: 'separator', line: 1 },
      { kind: 'separator', line: 2 },
    ])
  })

  it('adds up to the amount, and a blank cell is a row without lines', () => {
    expect(registerLinesProblems('', euros(3620))).toEqual([])
    expect(registerLinesProblems('Development | 3000.00\nMaintenance | 620.00', euros(3620))).toEqual([])
    expect(registerLinesProblems('Development | 3000.00\nMaintenance | 600.00', euros(3620))).toEqual([{ kind: 'total', total: euros(3600), amount: euros(3620) }])
  })

  const cells = { number: '11-1-26', client: 'north', item: 'Development; Maintenance', amount: 3620, issued: serialFromCivilDate(civil('2026-11-30')) }

  it('reads lines that do not add up to the amount as none, reports the row, and keeps the amount', () => {
    const reading = readInvoices(recordsOfRows(CORE_TABS.invoices, [{ sheetRow: 2, cells: { ...cells, lines: 'Development | 3000.00\nMaintenance | 600.00' } }]), new Set(['north']))

    expect(reading.facts).toHaveLength(1)
    expect(reading.facts[0]).not.toHaveProperty('lines')
    expect(reading.facts[0]!.amount).toBe(euros(3620))
    expect(reading.problems.map((problem) => companyEn.bookProblem(problem.reason))).toEqual([
      'lines reads as blank, so a re-export starts from one line of the item at the amount. The lines add up to €3,600.00, not the amount of €3,620.00.',
    ])
  })

  it('refuses a write of lines that do not add up to the amount, and takes a due date change on a row whose lines were broken in the sheet', () => {
    const broken = { number: '11-1-26', amount: 3620, lines: 'Development | 3000.00\nMaintenance | 600.00' }

    expect(invoiceChangeRefusals([{ before: null, after: broken }], []).map(receivablesEn.refusal)).toEqual([
      'The lines of invoice 11-1-26 cannot be saved. The lines add up to €3,600.00, not the amount of €3,620.00.',
    ])
    expect(invoiceChangeRefusals([{ before: { ...broken, lines: '' }, after: broken }], [])).toHaveLength(1)
    expect(invoiceChangeRefusals([{ before: broken, after: broken }], [])).toEqual([])
    expect(invoiceChangeRefusals([{ before: broken, after: { ...broken, amount: 3600 } }], [])).toEqual([])
  })
})

describe('what keeps an invoice from being made', () => {
  const client: Client = { slug: 'north', name: 'North Ltd', ibans: [], invoicing: { ...NO_CLIENT_INVOICING, address: '1 Road', reverseCharge: true } }
  const issuer = { ...DEFAULT_SETTINGS.invoicing, name: 'Example Studio', address: 'Street 1', oib: '12345678901', iban: 'HR6212345670000000001', place: 'Split', signatory: 'Ana' }

  it('needs the issuer’s details and the client’s address and reverse charge', () => {
    expect(invoiceProblems(issuer, client)).toEqual([])
    expect(invoiceProblems({ ...issuer, oib: '', place: '' }, client).map(invoicingEn.run.problem)).toEqual(['The invoice terms on Invoicing, Clients need your OIB, the place of issue.'])
    expect(invoiceProblems(issuer, { ...client, invoicing: { ...client.invoicing, address: '', reverseCharge: false } }).map(invoicingEn.run.problem)).toEqual([
      'Invoicing, Clients needs an address for North Ltd.',
      'The app makes invoices without VAT for clients on reverse charge only. Tick reverse charge for North Ltd on Invoicing, Clients if it accounts for the VAT, or make this invoice elsewhere.',
    ])
  })
})

describe('the invoice mail', () => {
  const values = { number: '10-1-26', issued: civil('2026-10-21'), language: 'en', client: 'North Ltd', company: 'Example Studio', signatory: 'Ana Čolić' }

  it('fills the subject and body, with the month in the client’s language', () => {
    expect(filledMail('Invoice {number} - {month}', values)).toBe('Invoice 10-1-26 - October 2026')
    expect(filledMail(DEFAULT_MAIL_BODY, values)).toBe("Hello,\n\nI'm sending you the invoice for October 2026 in the attachment.\n\nBest regards,\nAna Čolić")
    expect(monthInLanguage(civil('2026-10-21'), 'hr')).toMatch(/^listopad/)
    expect(patternInWords(mailTemplateProblem('{month} {when}'))).toBe('{when} is not one of {month}, {number}, {client}, {company}, {signatory}')
  })

  it('opens Gmail’s compose window filled in when the draft is off', () => {
    const url = new URL(gmailComposeUrl({ to: 'a@example.com', subject: 'Invoice 10-1-26', body: 'Hello,\nčć' }))
    expect(url.origin).toBe('https://mail.google.com')
    expect(Object.fromEntries(url.searchParams)).toEqual({ view: 'cm', fs: '1', to: 'a@example.com', su: 'Invoice 10-1-26', body: 'Hello,\nčć' })
  })

  it('makes one MIME message with the PDF attached, in base64url', () => {
    const pdf = new TextEncoder().encode('%PDF-1.7 test')
    const raw = rawInvoiceMessage({ to: 'a@example.com', subject: 'Račun 10-1-26', body: 'Pozdrav,\nAna' }, '2026-10-north-invoice.pdf', pdf)
    expect(raw).not.toMatch(/[+/=]/)
    const message = new TextDecoder().decode(Uint8Array.from(atob(raw.replaceAll('-', '+').replaceAll('_', '/')), (letter) => letter.charCodeAt(0)))
    expect(message).toContain('To: a@example.com\r\n')
    expect(message).toContain(`Subject: =?UTF-8?B?${btoa(String.fromCharCode(...new TextEncoder().encode('Račun 10-1-26')))}?=\r\n`)
    expect(message).toContain('Content-Disposition: attachment; filename="2026-10-north-invoice.pdf"')
    expect(message).toContain(btoa('%PDF-1.7 test'))
  })
})

describe('invoice settings and client details', () => {
  it('reads the invoice keys, with the generator’s defaults for a blank value', () => {
    const { settings, problems } = parseSettings([
      { key: 'invoice_company_name', value: 'Example Studio d.o.o.' },
      { key: 'invoice_iban', value: 'hr62 1234 5670 0000 0000 1' },
      { key: 'invoice_number_pattern', value: '' },
      { key: 'invoice_mail_body', value: 'Hello,\r\n\r\n{month}' },
      { key: 'invoice_file_path', value: '{yyyy}/{client}.txt' },
      { key: 'invoice_mail_subject', value: 'Invoice\n {month}' },
    ])
    expect(settings.invoicing).toMatchObject({
      name: 'Example Studio d.o.o.',
      iban: 'HR6212345670000000001',
      numberPattern: DEFAULT_NUMBER_PATTERN,
      mailBody: 'Hello,\n\n{month}',
      filePath: DEFAULT_FILE_PATH,
      mailSubject: 'Invoice {month}',
    })
    expect(problems.map(worded)).toEqual([
      { id: recordIdOf(SETTING_RECORDS, 'invoice_file_path'), label: 'invoice_file_path', reason: 'the path ends in a file name such as {yyyy}-{mm}-{client}-invoice.pdf, so the default is used' },
    ])
    expect(settingsErrorsInWords({ ...DEFAULT_SETTINGS, invoicing: { ...DEFAULT_SETTINGS.invoicing, iban: 'HR00', oib: 'HR 1234 5678', numberPattern: '{yy}' } })).toEqual({
      iban: '"HR00" is not an IBAN',
      oib: '"12345678" is not an OIB, which is eleven digits ending in its check digit',
      numberPattern: 'the pattern needs {n}, the sequence, exactly once',
    })
  })

  it('reads each client’s invoice details, a blank reverse charge as FALSE and invoice lines that break a rule as none', () => {
    const reading = readClients(
      recordsOfRows(CORE_TABS.clients, [
        { sheetRow: 2, cells: { client: 'north', name: 'North Ltd', iban: 'XX00FAKE0101' } },
        { sheetRow: 3, cells: { client: 'east', iban: 'XX00FAKE0102', address: '1 Road', invoice_mail: 'ap@east.example', mail_language: 'HR', reverse_charge: true } },
        { sheetRow: 4, cells: { client: 'south', iban: 'XX00FAKE0103', mail_language: 'not a language tag', reverse_charge: 'maybe' } },
        { sheetRow: 5, cells: { client: 'west', iban: 'XX00FAKE0104', invoice_lines: 'Software services for {month} | Monthly Fee\nCosts billed on' } },
        { sheetRow: 6, cells: { client: 'up', iban: 'XX00FAKE0105', invoice_lines: 'Development\nMaintenance | Hosting' } },
      ]),
    )
    expect(reading.facts.map((client) => [client.slug, client.invoicing])).toEqual([
      ['north', NO_CLIENT_INVOICING],
      ['east', { ...NO_CLIENT_INVOICING, address: '1 Road', invoiceMail: 'ap@east.example', mailLanguage: 'hr', reverseCharge: true }],
      ['south', NO_CLIENT_INVOICING],
      [
        'west',
        {
          ...NO_CLIENT_INVOICING,
          lines: [
            { text: 'Software services for {month}', items: ['Monthly Fee'] },
            { text: 'Costs billed on', items: [] },
          ],
        },
      ],
      ['up', NO_CLIENT_INVOICING],
    ])
    expect(reading.problems.map(worded)).toEqual([
      { id: recordIdOf(CLIENT_RECORDS, 'south'), label: 'south', reason: '"not a language tag" is not a language such as en or hr, so the mail is written in English' },
      { id: recordIdOf(CLIENT_RECORDS, 'south'), label: 'south', reason: 'reverse_charge "maybe" is neither TRUE nor FALSE, so it reads as FALSE' },
      {
        id: recordIdOf(CLIENT_RECORDS, 'up'),
        label: 'up',
        reason: 'invoice_lines reads as blank, so each open plan row makes a line of the invoice. Line 1: only the last line can name no plan item, since it takes every plan item no line names',
      },
    ])
  })
})

describe('a change to a client', () => {
  it('keeps every stored field it does not name, clears a blank one, and stores the invoice lines only while there are some', () => {
    const stored = storedFieldsOfValues({ client: 'north', iban: 'XX00FAKE0101', address: '1 Road', reverse_charge: true, invoice_lines: 'Fees | Monthly Fee', note_from_elsewhere: 'kept' })

    const changed = clientFieldsWith(stored, { texts: { client: ' North ', address: '' } })
    expect(Object.keys(changed).sort()).toEqual(['client', 'iban', 'invoice_lines', 'note_from_elsewhere', 'reverse_charge'])
    expect(clientOfFields(changed).invoicing.lines).toEqual([{ text: 'Fees', items: ['Monthly Fee'] }])

    const cleared = clientFieldsWith(stored, { reverseCharge: false, lines: [] })
    expect(clientOfFields(cleared).invoicing).toEqual({ ...NO_CLIENT_INVOICING, address: '1 Road' })
    expect(cleared.invoice_lines).toBeUndefined()
  })
})

describe("the company's VAT ID", () => {
  it('is HR and its OIB, and blank while the OIB is', () => {
    expect([companyVatId({ oib: '12345678903' }), companyVatId({ oib: '' })]).toEqual(['HR12345678903', ''])
  })

  it('takes a pasted VAT ID as its OIB, and holds eleven digits ending in their check digit', () => {
    const { settings, problems } = parseSettings([{ key: 'invoice_oib', value: 'hr 123 4567 8903' }])
    expect(settings.invoicing.oib).toBe('12345678903')
    expect(problems).toEqual([])
    expect(typedOib(' HR12345678903 ')).toBe('12345678903')
    expect(settingsErrorsInWords({ ...DEFAULT_SETTINGS, invoicing: { ...DEFAULT_SETTINGS.invoicing, oib: 'HR 123 456 789 03' } })).toEqual({})
    expect(changedSettings(DEFAULT_SETTINGS, { ...DEFAULT_SETTINGS, invoicing: { ...DEFAULT_SETTINGS.invoicing, oib: 'HR 123 456 789 03' } })).toEqual([{ key: 'invoice_oib', value: '12345678903' }])
    expect(settingsErrorsInWords({ ...DEFAULT_SETTINGS, invoicing: { ...DEFAULT_SETTINGS.invoicing, oib: '12345678901' } })).toEqual({
      oib: '"12345678901" is not an OIB, which is eleven digits ending in its check digit',
    })
  })

  it('follows the OIB, whatever VAT ID older books typed', () => {
    const { settings, problems } = parseSettings([
      { key: 'invoice_vat_id', value: 'HR99999999999' },
      { key: 'invoice_oib', value: '12345678903' },
    ])
    expect(companyVatId(settings.invoicing)).toBe('HR12345678903')
    expect(problems).toEqual([])
  })
})
