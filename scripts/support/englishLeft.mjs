/**
 * Finds English left on a Croatian screen. The English words are every word the `en` side of the
 * app's `words.ts` files writes and no Croatian text of the app does, so a loanword Croatian keeps,
 * such as plan or status, never counts. A Croatian screen may still show English that is data, such
 * as what the fake files store as typed or a key in the identifier style. Each such case is a named
 * entry of `ENGLISH_ALLOWED`, and nothing else gets through.
 */

import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import * as XLSX from 'xlsx'

import { unlabelledName } from '../../src/apps/company/workbook/domain/seededNames.ts'
import { categoryMovePlanRecords, fakeWorkbookDocument, longNamedAsset } from '../../src/apps/company/workbook/infrastructure/fake/fakeWorkbook.ts'
import { templateColumnNames } from '../../src/apps/company/workbook/infrastructure/workbookTemplate.ts'
import { WORKBOOK_TABS } from '../../src/apps/company/workbook/infrastructure/workbookSnapshot.ts'
import { NEW_BOOKS_TITLE } from '../../src/apps/company/workbook/presentation/workbookFiles.ts'
import { DEFAULT_MAIL_SUBJECT } from '../../src/apps/company/invoicing/domain/invoiceMail.ts'
import { en as settingsEnglish } from '../../src/apps/company/settings/domain/words.ts'
import { sampleCamtXml, sampleTableFile } from '../../src/apps/company/imports/infrastructure/fake/sampleImportFiles.ts'
import { fakeMails } from '../../src/apps/company/mail/infrastructure/fake/fakeMailbox.ts'
import { FAKE_SEARCH_FAILURE } from '../../src/shared/mail/infrastructure/fake/fakeMail.ts'
import { FAKE_BOOKS_FOLDER } from '../../src/shared/storage/infrastructure/fake/fakeDriveSession.ts'
import { fakeStaffOf } from '../../src/apps/company/packs/hr-doo/infrastructure/fake/fakeStaff.ts'
import { en as scenariosEnglish } from '../../src/apps/company/packs/hr-doo/domain/scenarios/words.ts'
import { CROATIAN_TERM_LABELS } from '../../src/apps/company/packs/hr-doo/ruleset/presentation/termLabels.ts'
import { FAKE_LOANS_SETS, fakeLoansDocument } from '../../src/apps/loans/workbook/infrastructure/fake/fakeLoans.ts'
import { FAKE_ASSETS_SETS, fakeAssetsDocument } from '../../src/apps/assets/workbook/infrastructure/fake/fakeAssets.ts'
import { starterCategories } from '../../src/apps/spending/categories/domain/starterCategories.ts'
import { sampleManyShopsRows, sampleMissingAccountsRows, sampleRevolutRows } from '../../src/apps/spending/statements/infrastructure/fake/sampleRevolutFiles.ts'
import { FAKE_SPENDING_SETS, fakeBeforeItemsDocument, fakeSpendingDocument } from '../../src/apps/spending/workbook/infrastructure/fake/fakeSpending.ts'
import { fakeInvestmentsDocument } from '../../src/apps/investments/workbook/infrastructure/fake/fakeInvestments.ts'
import { fakePricesFile } from '../../src/apps/investments/prices/infrastructure/fake/fakePrices.ts'
import { sampleWorkbookGrid } from '../../src/apps/investments/imports/infrastructure/fake/sampleWorkbook.ts'
import { IBKR_FLEX_RECIPE } from '../../src/apps/investments/mail/domain/ibkrFlexRecipe.ts'
import { civilDate } from '../../src/shared/calendar/civilDate.ts'
import { hr as syncCroatian } from '../../src/shared/sync/presentation/words.ts'
import { textAround } from '../../src/shared/text/textAround.ts'
import { installHrDooPack } from './installPack.mjs'
import { SAMPLE_DAY } from './pageClock.mjs'

const SOURCE = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'src')

/** The text of every file under `folder` that `wanted` picks by its path. */
function sourcesUnder(folder, wanted) {
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const path = join(folder, entry.name)
    if (entry.isDirectory()) return sourcesUnder(path, wanted)
    return wanted(path) ? [readFileSync(path, 'utf8')] : []
  })
}

/**
 * The string literals of a stretch of TypeScript, each static part of a template on its own, with
 * comments and regular expressions skipped, since a comment in the Croatian half is English.
 */
function stringLiterals(source) {
  const found = []
  let index = 0
  // A slash after one of these, or after return, opens a regular expression rather than dividing.
  const startsRegex = () => {
    const before = source.slice(0, index).trimEnd()
    return before === '' || /[(,=:[!&|?{};]$/.test(before) || /\breturn$/.test(before)
  }
  const skipRegex = () => {
    let inClass = false
    for (index += 1; index < source.length; index += 1) {
      const char = source[index]
      if (char === '\\') index += 1
      else if (char === '[') inClass = true
      else if (char === ']') inClass = false
      else if (char === '/' && !inClass) break
    }
    index += 1
    while (/[a-z]/.test(source[index] ?? '')) index += 1
  }
  const readQuoted = (quote) => {
    let text = ''
    for (index += 1; index < source.length && source[index] !== quote; index += 1) {
      if (source[index] === '\\') index += 1
      text += source[index]
    }
    index += 1
    found.push(text)
  }
  const readTemplate = () => {
    let text = ''
    for (index += 1; index < source.length && source[index] !== '`'; index += 1) {
      if (source[index] === '\\') {
        index += 1
        text += source[index]
      } else if (source.startsWith('${', index)) {
        found.push(text)
        text = ''
        index += 2
        readCode(true)
        index -= 1
      } else {
        text += source[index]
      }
    }
    index += 1
    found.push(text)
  }
  const readCode = (untilClosingBrace) => {
    let depth = 0
    while (index < source.length) {
      if (source.startsWith('//', index)) {
        const end = source.indexOf('\n', index)
        index = end === -1 ? source.length : end
      } else if (source.startsWith('/*', index)) {
        const end = source.indexOf('*/', index + 2)
        index = end === -1 ? source.length : end + 2
      } else if (source[index] === '/' && startsRegex()) {
        skipRegex()
      } else if (source[index] === "'" || source[index] === '"') {
        readQuoted(source[index])
      } else if (source[index] === '`') {
        readTemplate()
      } else {
        if (source[index] === '{') depth += 1
        if (source[index] === '}') {
          if (untilClosingBrace && depth === 0) {
            index += 1
            return
          }
          depth -= 1
        }
        index += 1
      }
    }
  }
  readCode(false)
  return found
}

/** A key with dots, hyphens, colons or underscores, a path, a mail address or a camelCase name, which counts as no word of either language. */
const IDENTIFIER_LIKE = /(?<![\p{L}\d])[\p{Ll}\d]+(?:[._/@:-][\p{L}\d]+)+|\p{Ll}+\p{Lu}[\p{L}\d]*/gu

/** The words of a text as written, two letters or more. */
function wordsAsWritten(text) {
  return (text.replace(IDENTIFIER_LIKE, ' ').match(/\p{L}+/gu) ?? []).filter((word) => word.length > 1)
}

function wordsOf(text) {
  return wordsAsWritten(text).map((word) => word.toLowerCase())
}

installHrDooPack()

/** A field of the file a Croatian reason names after the word polje, as the file stores it, such as polje amount. */
const FIELD_AFTER_POLJE = /(?<=(?:^|[\s(])[Pp]olj(?:e|a|u) )[\p{Ll}\d_]+(?: i [\p{Ll}\d_]+)?/gu

/** A placeholder of a file name or mail template, such as {client}. */
const PLACEHOLDER = /\{[a-z]+\}/g

const FAKE_SAVED_AT = '2026-10-16T08:00:00.000Z'

/** The fake books that give a donation and a listed sponsorship, in categories of their own. */
const GIVING_DOCUMENT = fakeWorkbookDocument(FAKE_SAVED_AT, 'browser', null, true)

/** The files of the fake build, whose records hold what it stores as typed. */
const FAKE_DOCUMENTS = [
  fakeWorkbookDocument(FAKE_SAVED_AT, 'drive'),
  fakeWorkbookDocument(FAKE_SAVED_AT, 'browser'),
  GIVING_DOCUMENT,
  ...['one-employee', 'five-employees'].map((variant) => fakeWorkbookDocument(FAKE_SAVED_AT, 'drive', fakeStaffOf(variant))),
  ...FAKE_LOANS_SETS.map((set) => fakeLoansDocument(FAKE_SAVED_AT, set)),
  ...['sample', 'cash-below-zero'].map((variant) => fakeInvestmentsDocument(FAKE_SAVED_AT, variant)),
  ...FAKE_ASSETS_SETS.map((set) => fakeAssetsDocument(FAKE_SAVED_AT, set)),
  ...FAKE_SPENDING_SETS.map((set) => fakeSpendingDocument(FAKE_SAVED_AT, set, SAMPLE_DAY)),
  fakeBeforeItemsDocument(FAKE_SAVED_AT, SAMPLE_DAY),
]

/** The words of the field names of the Company, Loans, Investments, Assets and Spending files, which a Croatian reason writes in lower case as the file stores them. */
const FILE_FIELDS = new Set(
  [
    ...WORKBOOK_TABS.flatMap((tab) => templateColumnNames(tab)),
    ...FAKE_DOCUMENTS.flatMap((document) => Object.values(document.records).flatMap((records) => records.flatMap((record) => Object.keys(record)))),
  ].flatMap((field) => field.split('_')),
)

/** File field words that are Croatian words too, so a Croatian sentence writes them in lower case for their own sake. */
const CROATIAN_HOMOGRAPHS = new Set(['to', 'on', 'date', 'instrument', 'km'])

/** Each words file's English and Croatian halves, as the strings each writes. */
const HALVES = sourcesUnder(SOURCE, (path) => path.endsWith('/words.ts')).map((source) => {
  const croatianStart = source.search(/^export const hr\b/m)
  const englishStart = source.search(/^export const en\b/m)
  const wordsStart = source.search(/^export const words\b/m)
  // A lower-case key the Croatian half compares or looks up, such as 'operating', is no Croatian word.
  const croatian = stringLiterals(source.slice(croatianStart, wordsStart === -1 ? undefined : wordsStart)).filter((text) => !/^[a-z][a-z\d_.-]*$/.test(text))
  return { english: stringLiterals(source.slice(englishStart, croatianStart)), croatian }
})

/** The rule titles Croatian screens show, which sit beside the rules rather than in a words file. */
const CROATIAN_RULE_TITLES = stringLiterals(readFileSync(join(SOURCE, 'apps/company/packs/hr-doo/ruleset/presentation/ruleTitles.ts'), 'utf8'))

/** The labels Croatian screens give the rules' terms, which sit beside the rules rather than in a words file. */
const CROATIAN_TERM_LABEL_TEXTS = Object.values(CROATIAN_TERM_LABELS)

/** The names Spending's starter categories take in Croatian, which sit beside the categories rather than in a words file. */
const CROATIAN_STARTER_CATEGORIES = starterCategories('hr').map((category) => category.name)

/** A Croatian text without what it names as the file stores it: a quoted key, a field after polje or a placeholder. */
function namedAsStored(text) {
  return text
    .replace(/„[^„”]*”/gu, ' ')
    .replace(FIELD_AFTER_POLJE, ' ')
    .replace(PLACEHOLDER, ' ')
}

const CROATIAN_WORDS = new Set(
  [...HALVES.flatMap((half) => half.croatian), ...CROATIAN_RULE_TITLES, ...CROATIAN_TERM_LABEL_TEXTS, ...CROATIAN_STARTER_CATEGORIES]
    .map(namedAsStored)
    .flatMap(wordsAsWritten)
    .filter((word) => word !== word.toLowerCase() || !FILE_FIELDS.has(word) || CROATIAN_HOMOGRAPHS.has(word))
    .map((word) => word.toLowerCase()),
)

/** The words that mark English: written in English and never in Croatian. */
export const ENGLISH_WORDS = new Set(
  HALVES.flatMap((half) => half.english)
    .flatMap(wordsOf)
    .filter((word) => !CROATIAN_WORDS.has(word)),
)

/** What Kuna writes into a file in English and names in Croatian on a Croatian screen, so it is never data that may stay English. */
const SEEDED_IN_ENGLISH = new Set([
  ...Object.values(settingsEnglish.bucketLabels),
  ...Object.values(scenariosEnglish.starting),
  NEW_BOOKS_TITLE,
  ...starterCategories('en').map((category) => category.name),
])

/** Every string anywhere in a value, such as a fake file's records. */
function stringsIn(value) {
  if (typeof value === 'string') return [value]
  if (value === null || typeof value !== 'object') return []
  return Object.values(value).flatMap(stringsIn)
}

/**
 * Text the fake build keeps as typed: the records of its files, of the plan rows a category move adds and of the asset a long name adds, the mail of its mailbox, its Drive
 * folder and the rows of the sample statement, bank export and portfolio workbook. A single lower-case word is a stored
 * kind such as `computers`, which a screen names in Croatian, so it is not data that may stay English.
 */
async function typedInFakeFiles() {
  const camt = [...sampleCamtXml().matchAll(/>([^<>]+)</g)].map((match) => match[1])
  const table = XLSX.read(await sampleTableFile(), { type: 'buffer' })
  const tableCells = Object.values(table.Sheets).flatMap((sheet) => XLSX.utils.sheet_to_json(sheet, { header: 1, raw: false }).flat())
  return [
    ...FAKE_DOCUMENTS.flatMap(stringsIn),
    ...categoryMovePlanRecords().flatMap(stringsIn),
    ...stringsIn(longNamedAsset()),
    ...fakeMails('held-statement').flatMap(stringsIn),
    FAKE_BOOKS_FOLDER,
    ...camt,
    ...tableCells.map(String),
    ...sampleWorkbookGrid().flat().map(String),
    ...sampleRevolutRows(civilDate(2026, 10, 16)).flat(),
    ...sampleMissingAccountsRows(civilDate(2026, 10, 16)).flat(),
    ...sampleManyShopsRows(civilDate(2026, 10, 16)).flat(),
  ]
    .map((text) => text.trim())
    .filter((text) => !SEEDED_IN_ENGLISH.has(text) && !/^\p{Ll}+$/u.test(text) && wordsOf(text).some((word) => ENGLISH_WORDS.has(word)))
}

const TYPED_IN_FAKE_FILES = await typedInFakeFiles()

/** Every whole text the English halves write, such as the label Split. */
const ENGLISH_LABELS = new Set(HALVES.flatMap((half) => half.english).map((text) => text.trim().toLowerCase()))

/** One-word typed texts that are English labels too, such as the town Split, which pass only in quotes so a button left in English cannot pass as one. */
const TYPED_LABELS = new Set(TYPED_IN_FAKE_FILES.filter((text) => wordsOf(text).length === 1 && ENGLISH_LABELS.has(text.toLowerCase())).map((text) => text.toLowerCase()))

/** The labels a category shows without one of its own, where Kuna has no Croatian name for its slug. */
function unseededCategoryLabels() {
  const slugs = new Set(
    [FAKE_DOCUMENTS[0], GIVING_DOCUMENT]
      .flatMap((document) => Object.values(document.records))
      .flat()
      .map((record) => record.category)
      .filter((slug) => typeof slug === 'string' && slug !== ''),
  )
  return [...slugs].filter((slug) => unlabelledName(slug, 'hr') === unlabelledName(slug, 'en')).map((slug) => unlabelledName(slug, 'en'))
}

/** A template of the invoice mail or lines as a pattern, its placeholders filled in English as the client's mail language asks. */
function filledInClientLanguage(templates) {
  const fills = { '{number}': '[\\w./-]+', '{month}': '\\p{L}+ \\d{4}' }
  const patterns = templates.map((template) =>
    template
      .split(/(\{\w+\})/)
      .map((part) => fills[part] ?? (part.startsWith('{') ? '.+?' : escaped(part)))
      .join(''),
  )
  return new RegExp(patterns.join('|'), 'gu')
}

/** Google's description after the Croatian label that says the words are Google's. */
function googleSaysPattern() {
  const { before, after } = textAround(syncCroatian.googleSays)
  return new RegExp(`${escaped(before)}.*?${escaped(after)}`, 'gu')
}

/** The text of each invoice line the fake clients start from that names the month. */
function monthlyInvoiceLines() {
  return FAKE_DOCUMENTS.flatMap((document) => document.records.client ?? [])
    .flatMap((client) => (typeof client.invoice_lines === 'string' ? client.invoice_lines.split('\n') : []))
    .map((line) => line.split(' | ')[0])
    .filter((text, index, texts) => text.includes('{month}') && texts.indexOf(text) === index)
}

/**
 * What may stay English on a Croatian screen, each with why. An entry with `selector` lets through
 * every text inside an element it matches, and one with `pattern` what the pattern matches. One
 * with `texts` lets a text of several words through wherever it stands in a line, and a one-word
 * text only as a whole line or inside a quoted typed name. A typed one-word text that is also an
 * English label, such as the folder Books, passes only in quotes. With `oneWordAnywhere` a one-word
 * text passes anywhere as written, as a category's name does in a list of them.
 */
export const ENGLISH_ALLOWED = [
  {
    name: 'what a read sent',
    reason: 'The exact text a provider got, which is data with its keys in English, shown as it went.',
    selector: '[data-testid="chat-sent-text"]',
  },
  {
    name: 'an empty day field',
    reason: 'A DayField with no day shows its parts as Croatian writes them, dd. mm. gggg., and mm is the month there as in English.',
    selector: '[data-slot="segment"]',
  },
  {
    name: 'identifier style',
    reason: 'A setting key, a slug or a file name in the identifier style is shown as the file stores it.',
    selector: '.identifier',
  },
  {
    name: 'a Drive path',
    reason: "A folder on Drive keeps one name in every language, such as an app's subfolder under Kuna.",
    pattern: /„Moj disk › [^”]+”/gu,
  },
  {
    name: 'stored value in quotes',
    reason: 'A Croatian sentence quotes a stored key, kind or slug as the file stores it, such as „categories” or „accountant”.',
    pattern: /„[\p{Ll}\d_.-]+”/gu,
  },
  {
    name: 'field names after polje',
    reason: 'A Croatian reason names a field after the word polje as the file stores it, such as polje amount.',
    pattern: FIELD_AFTER_POLJE,
  },
  {
    name: 'template placeholders',
    reason: 'A file name or mail template takes its placeholders as written, such as {client} and {number}.',
    pattern: PLACEHOLDER,
  },
  {
    name: 'language names and codes',
    reason: "Settings names each language in itself, so English is called English on a Croatian screen, and a client's mail language is a code such as en.",
    texts: ['English', 'en'],
  },
  {
    name: 'the maker in the footer',
    reason: "The company's name is a proper noun and reads the same in every language.",
    texts: ['Domain Software Solutions'],
  },
  {
    name: 'file and folder on the books card',
    reason: 'The books card names the file and its Drive folder as they are stored, such as a folder named Books.',
    selector: '[data-testid="books-file-name"], [data-testid="drive-file-place"] a',
  },
  {
    name: 'typed in the fake files',
    reason: 'Names, descriptions and notes the fake build stores, and the rows of its sample statement and bank export, are data and show as typed.',
    texts: TYPED_IN_FAKE_FILES,
  },
  {
    name: 'country codes in the fund profile menus',
    reason: 'A country in a menu ends with its ISO code in capitals, and some codes read as English words, such as (NO) or (IS).',
    pattern: /\([A-Z]{2}\)/gu,
  },
  {
    name: 'a place name in the country menu',
    reason: 'Svalbard i Jan Mayen is a proper name, and Jan is also an English month.',
    texts: ['Svalbard i Jan Mayen'],
  },
  {
    name: 'an IBAN grouped by four',
    reason: "An IBAN is data the bank sends, shown in groups of four as on a transaction's page, and the fake files write FAKE in theirs.",
    pattern: /\b[A-Z]{2}\d{2}(?: [0-9A-Z]{4})+(?: [0-9A-Z]{1,3})?\b/gu,
  },
  {
    name: 'currency codes in the currency menus',
    reason: 'A currency menu lists ISO codes, and some read as English words in capitals.',
    pattern: /^(ALL|TOP|TRY)$/gu,
  },
  {
    name: "a bank's description of an account",
    reason: 'The IBAN, product and description a bank gives an account are shown as the bank sends them, and the fake banks send English.',
    selector: '[data-testid="spending-bank-account-about"]',
  },
  {
    name: "Google's description of a refusal",
    reason: 'Google describes a refused sign-in in English whatever the language, so the sync control shows it as Google wrote it after a label that says whose words they are.',
    selector: '[data-testid="sync-google-says"] [lang="en"]',
  },
  {
    name: "Google's description of a refusal in the top bar's button",
    reason: "The top bar's sync button says Google's description after the same label in its spoken name and title, which cannot mark it as English.",
    pattern: googleSaysPattern(),
  },
  {
    name: 'what the model wrote',
    reason: "An answer's parts are the model's own words, shown as they came, and the fake model answers in English.",
    selector: '[data-testid="cited-text"], [data-testid="cited-own-text"]',
  },
  {
    name: "the fake chat's pasted statement",
    reason: "The fake Company chat reads a pasted statement whose rows carry a bank's reference as their description, which is data and shows as the bank printed it.",
    pattern: /\bREF 100[1-3]\b/gu,
  },
  {
    name: 'fake Google failures',
    reason: 'The fake Gmail fails a search with this answer, which stands in for the answer Google sends and a real failure shows as Google wrote it.',
    texts: [FAKE_SEARCH_FAILURE],
  },
  {
    name: "the bank script's failure",
    reason: "The bank sync script passes on Enable Banking's failure as it wrote it, with its status and the error and message Enable Banking sent, which Kuna quotes after its own Croatian line.",
    pattern: /Enable Banking answered \d{3}(?::[^.„”]*)?/gu,
  },
  {
    name: "IBKR's section names",
    reason: "IBKR's query names its sections in English whatever the language, so the IBKR report's card and its misfit lines name them as IBKR prints them.",
    texts: IBKR_FLEX_RECIPE.sections.map((section) => section.name),
    oneWordAnywhere: true,
  },
  {
    name: "IBKR's product and menu names",
    reason: 'IBKR names its report, its query and its portal in English whatever the language, so Croatian copy names them as IBKR does.',
    texts: ['Activity Flex Query', 'Activity Flex', 'Flex Queries Delivery', 'Flex Queries', 'Flex Query', 'Performance & Reports', 'Email', 'Client Portal'],
  },
  {
    name: 'vendor words in fetched facts',
    reason: 'A company profile names its exchange in the vendor’s words, which a Croatian screen shows as the vendor sent them.',
    texts: Object.values(fakePricesFile('sample', '2026-10-30').facts.profiles).flatMap((profile) => (profile.exchange === null ? [] : [profile.exchange])),
  },
  {
    name: 'typed by the checks',
    reason: 'What the flows of the visual check type, and the search a screen opens with, are data like anything a person types.',
    texts: ['Paper and pens', 'Train tickets, changed', 'Checked in the editor.', 'purchase, laptop', '€200 a month', 'Flat by the sea', 'Dealer offer', 'Bakery by the port', 'Takeaway and delivery'],
  },
  {
    name: 'invoice mail in the client language',
    reason: 'An invoice mail leaves Kuna in the language the client reads, so its subject stays English for an English client on a Croatian screen.',
    pattern: filledInClientLanguage([DEFAULT_MAIL_SUBJECT]),
  },
  {
    name: 'invoice lines in the client language',
    reason: 'An invoice line names its month in the language the client reads, so it stays English for an English client on a Croatian screen.',
    pattern: filledInClientLanguage(monthlyInvoiceLines()),
  },
  {
    name: 'category labels Kuna did not seed',
    reason: 'A category with no label of its own shows its slug in words, and Kuna has Croatian names only for the slugs it seeds.',
    texts: unseededCategoryLabels(),
    oneWordAnywhere: true,
  },
  {
    name: 'cited law',
    reason: 'A section of docs/law the chat cites is named by its file and heading as the research writes them, which the language plan keeps English.',
    selector: '[data-testid="chat-citation"] [lang="en"]',
  },
]

const ALLOWED_SELECTORS = ENGLISH_ALLOWED.flatMap((entry) => (entry.selector === undefined ? [] : [entry.selector]))

function escaped(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

const ALLOWED_TEXTS = [...new Set(ENGLISH_ALLOWED.flatMap((entry) => entry.texts ?? []))].filter((text) => text !== '')

const ONE_WORD_TEXTS = ALLOWED_TEXTS.filter((text) => wordsOf(text).length === 1)

const ONE_WORD_ANYWHERE = ENGLISH_ALLOWED.flatMap((entry) => (entry.oneWordAnywhere ? entry.texts : [])).filter((text) => wordsOf(text).length === 1)

/** The allowed one-word texts, which pass as a whole line. */
const ALLOWED_LINES = new Set(ONE_WORD_TEXTS.map((text) => text.toLowerCase()).filter((text) => !TYPED_LABELS.has(text)))

/**
 * The allowed patterns, the allowed texts of several words, the longest first so a longer name goes
 * before a shorter one inside it, the one-word texts in quotes, and those that pass anywhere.
 */
const ALLOWED_PATTERNS = [
  ...ENGLISH_ALLOWED.flatMap((entry) => (entry.pattern === undefined ? [] : [entry.pattern])),
  ...ALLOWED_TEXTS.filter((text) => wordsOf(text).length > 1)
    .sort((first, second) => second.length - first.length)
    .map((text) => new RegExp(`(?<![\\p{L}\\d])${escaped(text)}(?![\\p{L}\\d])`, 'giu')),
  ...ONE_WORD_TEXTS.map((text) => new RegExp(`(?<=„[^„”]*)(?<![\\p{L}\\d])${escaped(text)}(?![\\p{L}\\d])(?=[^„”]*”)`, 'giu')),
  ...ONE_WORD_ANYWHERE.map((text) => new RegExp(`(?<![\\p{L}\\d])${escaped(text)}(?![\\p{L}\\d])`, 'gu')),
]

/**
 * Runs in the page: each visible text, and each placeholder, label for a screen reader, tooltip and
 * the page title, with whether an allowed selector holds it.
 */
function textsOnScreen(selectors) {
  const texts = new Map()
  const add = (raw, allowed) => {
    const text = raw.replace(/\s+/g, ' ').trim()
    if (text !== '') texts.set(text, (texts.get(text) ?? true) && allowed)
  }
  const shown = (element) => element.getClientRects().length > 0 && getComputedStyle(element).visibility !== 'hidden'
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
    const parent = node.parentElement
    if (parent === null || parent.closest('script, style, noscript, template') !== null || !shown(parent)) continue
    add(
      node.textContent,
      selectors.some((selector) => parent.closest(selector) !== null),
    )
  }
  for (const element of document.querySelectorAll('[placeholder], [aria-label], [title], [alt]')) {
    if (!shown(element)) continue
    for (const name of ['placeholder', 'aria-label', 'title', 'alt']) {
      const value = element.getAttribute(name)
      if (value !== null) add(value, false)
    }
  }
  add(document.title, false)
  return [...texts].map(([text, allowed]) => ({ text, allowed }))
}

/** The English words of a text once every allowed text in it is taken out. */
export function englishIn(text) {
  if (ALLOWED_LINES.has(text.toLowerCase()) || !wordsOf(text).some((word) => ENGLISH_WORDS.has(word))) return []
  const left = ALLOWED_PATTERNS.reduce((rest, pattern) => rest.replace(pattern, ' '), text)
  return [...new Set(wordsOf(left).filter((word) => ENGLISH_WORDS.has(word)))]
}

/** Each text on the page that is English and no entry of `ENGLISH_ALLOWED` lets through, with its English words. */
export async function englishLeftOn(page) {
  const texts = await page.evaluate(textsOnScreen, ALLOWED_SELECTORS)
  return texts.flatMap(({ text, allowed }) => {
    const english = allowed ? [] : englishIn(text)
    return english.length === 0 ? [] : [`English left on a Croatian screen: "${text.length > 140 ? `${text.slice(0, 140)}…` : text}" (${english.join(', ')})`]
  })
}
