import { SWATCHES } from '../../../../shared/charts/swatches'
import { language } from '../../../../shared/text/language'
import { listInWords } from '../../../../shared/text/listInWords'
import { plural } from '../../../../shared/text/translation'
import type { EnglishForms, Translation } from '../../../../shared/text/translation'
import { installedPack } from '../../packs/packContribution'
import { croatianBucket } from '../../workbook/domain/bucketNames'
import { en as bookEn, hr as bookHr } from '../../workbook/application/recordWords'
import type { SlugRefusal } from '../../workbook/domain/slug'
import type { DraftFieldProblem } from '../../workbook/domain/recordDrafts'
import type { VatTreatment } from '../../workbook/domain/vatTreatment'
import type { CategoryFieldProblem } from '../domain/categoryDrafts'
import type { CategoryRefusal, CategoryUse } from '../domain/categoryGuards'

// Croatian addresses the reader as vi, written lowercase inside a sentence.
// A role and a category keep their names as the categories tab stores them, such as owner-benefit and travel. A bucket takes its Croatian name in quotes.

const PALETTE = SWATCHES.map((swatch) => swatch.hex)

/** Each name in quotes, as a refusal lists categories and roles. */
function quoted(names: readonly string[]): string[] {
  return names.map((name) => `"${name}"`)
}

/** What names a category, such as "3 ledger rows" or "the rule merchant-model", in the language of the words given. The pack words its records in the app's language. */
function categoryUseIn(said: typeof en.uses, use: CategoryUse): string {
  switch (use.kind) {
    case 'ledger-rows':
      return plural(said.ledgerRows(use.count), use.count)
    case 'split-parts':
      return plural(said.splitParts(use.count), use.count)
    case 'rules': {
      const ids = use.ids.map((id) => id || said.ruleWithoutId)
      return ids.length === 1 ? said.rule(ids[0]!) : said.rules(ids.join(', '))
    }
    case 'pack-records':
      return installedPack().categoryNamingWords(use.records).counted(use.count)
  }
}

/** A refused category change in one language's sentences. */
function refusalIn(said: typeof en.refusals, uses: typeof en.uses, slugRefusal: (refusal: SlugRefusal) => string, refusal: CategoryRefusal): string {
  switch (refusal.kind) {
    case 'name':
      return slugRefusal(refusal.refusal.kind === 'in-use' ? { ...refusal.refusal, uses: refusal.refusal.uses.map((use) => categoryUseIn(uses, use)) } : refusal.refusal)
    case 'advances-bucket':
      return said.advancesBucket(refusal.category, refusal.advances)
    case 'colour':
      return said.colour(refusal.category, refusal.colour, PALETTE, PALETTE.length)
    case 'role-bucket':
      return said.roleBucket(refusal.category, refusal.bucket, refusal.role)
    case 'role-once':
      return said.roleOnce(refusal.category, refusal.role, refusal.others.length, listInWords(quoted(refusal.others)))
    case 'share-bucket':
      return said.shareBucket(refusal.category, refusal.bucket)
    case 'share-role':
      return said.shareRole(refusal.category, refusal.role)
    case 'unknown-roles':
      return said.unknownRoles(refusal.category, quoted(refusal.roles).join(', '))
    case 'no-class':
      return said.noClass(refusal.category)
    case 'one-class':
      return said.oneClass(refusal.category, refusal.classes)
    case 'class-vat':
      return said.classVat(refusal.category, refusal.taxClass, refusal.treatments, refusal.vat)
    case 'class-bucket':
      return said.classBucket(refusal.category, refusal.taxClass, refusal.buckets, refusal.bucket)
  }
}

/** A field problem of the categories editor in one language's words. */
function categoryFieldIn(said: typeof en.fields, draftField: (problem: DraftFieldProblem) => string, problem: CategoryFieldProblem): string {
  switch (problem.kind) {
    case 'not-a-bucket':
      return said.notABucket
    case 'unknown-roles':
      return said.unknownRoles(problem.roles.length, problem.roles.join(', '))
    case 'unknown-vat':
      return said.unknownVat
    case 'share-range':
      return said.shareRange
    case 'only-operating':
      return said.onlyOperating
    case 'role-first':
      return said.roleFirst(problem.role)
    default:
      return draftField(problem)
  }
}

export const en = {
  /** Why a change to the categories is refused. */
  refusals: {
    advancesBucket: (slug: string, advances: number) =>
      `"${slug}" stays in the operating or taxes bucket, since ${advances === 1 ? 'an owner advance carries it' : `${advances} owner advances carry it`} and an advance counts only as an operating cost or a tax.`,
    colour: (slug: string, colour: string, codes: readonly string[], count: number) =>
      `"${slug}" takes one of the ${count} colours of the palette, ${codes.join(', ')}, an own colour as #rrggbb that keeps 3:1 in the light theme, or none for its bucket's colour, not "${colour}".`,
    roleBucket: (slug: string, bucket: string, role: string) =>
      `"${slug}" is in the ${bucket} bucket, and only an owner-pay category carries the ${role} role, since the owner's part of a shared cost counts there.`,
    roleOnce: (slug: string, role: string, count: number, others: string) => `"${slug}" takes the ${role} role only once no other category carries it, and ${others} ${count === 1 ? 'does' : 'do'}.`,
    shareBucket: (slug: string, bucket: string) => `"${slug}" is in the ${bucket} bucket, and only an operating category holds an owner share.`,
    shareRole: (slug: string, role: string) => `"${slug}" holds an owner share only once a category carries the ${role} role, where the owner's part counts.`,
    unknownRoles: (slug: string, roles: string) => `"${slug}" takes only roles the app knows, not ${roles}.`,
    noClass: (slug: string) => `Pick a tax class for "${slug}".`,
    oneClass: (slug: string, classes: readonly string[]) => `Kuna counts a category one way, and "${slug}" has ${listInWords(classes)}.`,
    classVat: (slug: string, taxClass: string, treatments: readonly string[], vat: string) => `"${slug}" carries ${taxClass}, which allows only ${listInWords(treatments, 'or')}, not ${vat}.`,
    classBucket: (slug: string, taxClass: string, buckets: readonly string[], bucket: string) => `"${slug}" carries ${taxClass}, which allows only ${listInWords(buckets, 'or')}, not ${bucket}.`,
  },
  categoryRefusal: (refusal: CategoryRefusal): string => refusalIn(en.refusals, en.uses, bookEn.slugRefusal, refusal),
  categoryUse: (use: CategoryUse): string => categoryUseIn(en.uses, use),
  /** What names a category outside its tab, as a refusal and the editor's lock say it. */
  uses: {
    ledgerRows: (count: number): EnglishForms => ({ one: `${count} ledger row`, other: `${count} ledger rows` }),
    splitParts: (count: number): EnglishForms => ({ one: `${count} split part`, other: `${count} split parts` }),
    rule: (id: string) => `the rule ${id}`,
    rules: (ids: string) => `the rules ${ids}`,
    ruleWithoutId: 'one without an id',
  },
  /** A VAT treatment among the choices, by its name, while the tab stores its code. */
  vatTreatments: {
    none: 'No VAT',
    'deductible-25': 'Input VAT 25 %',
    'deductible-13': 'Input VAT 13 %',
    'deductible-5': 'Input VAT 5 %',
    'reverse-charge': 'Reverse charge',
    'foreign-vat': 'Foreign VAT',
    representation: 'Representation',
    'car-50': 'Passenger car, 50 %',
  } satisfies Record<VatTreatment, string>,
  /** What the categories editor says beside a field it cannot save. */
  fields: {
    notABucket: 'Not one of the six buckets',
    unknownRoles: (count: number, roles: string) => `Not ${count === 1 ? 'a role' : 'roles'} the app knows: ${roles}`,
    unknownVat: 'Not a VAT treatment the app knows',
    shareRange: 'A whole number from 0 to 100',
    onlyOperating: 'Only an operating category holds a share',
    roleFirst: (role: string) => `Give a category the ${role} role first`,
  },
  categoryField: (problem: CategoryFieldProblem): string => categoryFieldIn(en.fields, bookEn.draftField, problem),
}

export const hr: Translation<typeof en> = {
  refusals: {
    advancesBucket: (slug, advances) =>
      `„${slug}” ostaje u skupini ${croatianBucket('operating')} ili ${croatianBucket('taxes')} jer ${plural({ one: `je nosi ${advances} predujam vlasnika`, few: `je nose ${advances} predujma vlasnika`, other: `je nosi ${advances} predujmova vlasnika` }, advances)}, a predujam se broji samo kao poslovni rashod ili porez.`,
    colour: (slug, colour, codes, count) =>
      `„${slug}” uzima jednu od ${count} boja palete, ${codes.join(', ')}, vlastitu boju kao #rrggbb koja u svijetloj temi drži kontrast 3:1, ili nijednu za boju svoje skupine, a ne „${colour}”.`,
    roleBucket: (slug, bucket, role) =>
      `„${slug}” je u skupini ${croatianBucket(bucket)}, a ulogu ${role} ima samo kategorija skupine ${croatianBucket('owner-pay')} jer se ondje broji vlasnikov dio zajedničkog troška.`,
    roleOnce: (slug, role, count, others) =>
      `„${slug}” može dobiti ulogu ${role} tek kad je nema nijedna druga kategorija, a ${plural({ one: 'ima je', few: 'imaju je', other: 'imaju je' }, count)} ${others}.`,
    shareBucket: (slug, bucket) => `„${slug}” je u skupini ${croatianBucket(bucket)}, a udio vlasnika ima samo kategorija skupine ${croatianBucket('operating')}.`,
    shareRole: (slug, role) => `„${slug}” može imati udio vlasnika tek kad neka kategorija ima ulogu ${role}, u kojoj se broji vlasnikov dio.`,
    unknownRoles: (slug, roles) => `„${slug}” uzima samo uloge koje aplikacija poznaje, a ne ${roles}.`,
    noClass: (slug) => `Odaberite porezni tretman za „${slug}”.`,
    oneClass: (slug, classes) => `Kuna kategoriju broji na jedan način, a „${slug}” ima ${listInWords(classes)}.`,
    classVat: (slug, taxClass, treatments, vat) => `„${slug}” ima porezni tretman ${taxClass}, koji dopušta samo ${listInWords(treatments, 'or')}, a ne ${vat}.`,
    classBucket: (slug, taxClass, buckets, bucket) =>
      `„${slug}” ima porezni tretman ${taxClass}, koji dopušta samo skupinu ${listInWords(buckets.map(croatianBucket), 'or')}, a ne ${croatianBucket(bucket)}.`,
  },
  categoryRefusal: (refusal) => refusalIn(hr.refusals, hr.uses, bookHr.slugRefusal, refusal),
  categoryUse: (use) => categoryUseIn(hr.uses, use),
  uses: {
    ledgerRows: (count) => ({ one: `${count} stavka evidencije`, few: `${count} stavke evidencije`, other: `${count} stavki evidencije` }),
    splitParts: (count) => ({ one: `${count} dio podjele`, few: `${count} dijela podjele`, other: `${count} dijelova podjele` }),
    rule: (id) => `pravilo „${id}”`,
    rules: (ids) => `pravila ${ids}`,
    ruleWithoutId: 'jedno bez oznake',
  },
  vatTreatments: {
    none: 'Bez PDV-a',
    'deductible-25': 'Pretporez 25 %',
    'deductible-13': 'Pretporez 13 %',
    'deductible-5': 'Pretporez 5 %',
    'reverse-charge': 'Prijenos porezne obveze',
    'foreign-vat': 'Strani PDV',
    representation: 'Reprezentacija',
    'car-50': 'Osobni automobil, 50 %',
  },
  fields: {
    notABucket: 'Nije jedna od šest skupina',
    unknownRoles: (count, roles) => `${plural({ one: 'Uloga koju', few: 'Uloge koje', other: 'Uloge koje' }, count)} aplikacija ne poznaje: ${roles}`,
    unknownVat: 'Aplikacija ne poznaje taj PDV tretman',
    shareRange: 'Cijeli broj od 0 do 100',
    onlyOperating: `Udio može imati samo kategorija skupine ${croatianBucket('operating')}`,
    roleFirst: (role) => `Najprije nekoj kategoriji dajte ulogu ${role}`,
  },
  categoryField: (problem) => categoryFieldIn(hr.fields, bookHr.draftField, problem),
}

export const words = language === 'hr' ? hr : en

/** A VAT treatment as the categories editor names it, or as stored for one it does not know. */
export function vatTreatmentLabel(treatment: string): string {
  return Object.entries(words.vatTreatments).find(([value]) => value === treatment)?.[1] ?? treatment
}
