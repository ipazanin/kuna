import { globSync, readFileSync } from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'
import ts from 'typescript'
import { describe, expect, it } from 'vitest'

const root = join(import.meta.dirname, '..')
const catalogue = readFileSync(join(root, '.agents/skills/kuna-design/components.md'), 'utf8')
const specimens = globSync(['src/shell/gallery/**/*.vue', 'src/apps/*/gallery/**/*.vue'], { cwd: root })
  .map((file) => readFileSync(join(root, file), 'utf8'))
  .join('\n')
const components = globSync('src/shared/ui/*.vue', { cwd: root }).map((file) => basename(file, '.vue'))

/** A component the gallery shows only inside the component that draws it. */
const SHOWN_THROUGH: Readonly<Record<string, string>> = { ChartCanvas: 'ChartCard', ComparedFigure: 'ScenarioComparison' }

/** The areas whose files a catalogue row counts, by the column that holds the count. A gallery specimen is not a use. */
const AREAS: Readonly<Record<string, string>> = {
  Company: 'src/apps/company/**/*.vue',
  Loans: 'src/apps/loans/**/*.vue',
  Investments: 'src/apps/investments/**/*.vue',
  Assets: 'src/apps/assets/**/*.vue',
  Spending: 'src/apps/spending/**/*.vue',
  Shell: 'src/shell/**/*.vue',
  Shared: 'src/shared/**/*.vue',
}
const sources = Object.entries(AREAS).map(([area, pattern]) => ({
  area,
  files: globSync(pattern, { cwd: root })
    .filter((file) => !file.includes('/gallery/'))
    .map((file) => ({ path: file, name: basename(file, '.vue'), text: readFileSync(join(root, file), 'utf8') })),
}))

interface CatalogueRow {
  readonly name: string
  readonly props: string
  readonly usedBy: Readonly<Record<string, number>>
}

/** The rows of every catalogue table whose header starts with "Component", with its Props cell and the count of files each area column gives. */
function catalogueRows(markdown: string): CatalogueRow[] {
  let header: readonly string[] | null = null
  return markdown.split('\n').flatMap((line) => {
    if (!line.startsWith('|')) {
      header = null
      return []
    }
    const cells = line
      .split(/(?<!\\)\|/)
      .slice(1, -1)
      .map((cell) => cell.trim())
    if (cells[0] === 'Component') {
      header = cells
      return []
    }
    const name = /^`([A-Z]\w*)`$/.exec(cells[0] ?? '')?.[1]
    const columns = header
    if (columns === null || name === undefined) return []
    return [{ name, props: cells[columns.indexOf('Props')] ?? '', usedBy: Object.fromEntries(Object.keys(AREAS).map((area) => [area, Number(cells[columns.indexOf(area)])])) }]
  })
}

/** Whether the file imports the shared component, rather than one of its own app's that has the same name. */
function importsShared(file: { readonly path: string; readonly text: string }, name: string): boolean {
  const shared = join(root, 'src/shared/ui', `${name}.vue`)
  return [...file.text.matchAll(new RegExp(`from '([^']*/${name}\\.vue)'`, 'g'))].some((found) => resolve(join(root, dirname(file.path)), found[1]!) === shared)
}

/** How many files of each area render the shared component, leaving out the component's own file. */
function usesOf(name: string): Record<string, number> {
  const tag = new RegExp(`<${name}[\\s/>]`)
  return Object.fromEntries(sources.map(({ area, files }) => [area, files.filter((file) => file.name !== name && tag.test(file.text) && importsShared(file, name)).length]))
}

/** The TypeScript of every script block of a component, read as one source. */
function scriptOf(name: string): ts.SourceFile {
  const text = readFileSync(join(root, 'src/shared/ui', `${name}.vue`), 'utf8')
  const scripts = [...text.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map((block) => block[1]!).join('\n')
  return ts.createSourceFile(`${name}.ts`, scripts, ts.ScriptTarget.ESNext, true)
}

/** The member names a props type declares, following a union, an intersection and a type the same file declares. */
function membersOf(type: ts.Node, source: ts.SourceFile): string[] {
  if (ts.isTypeLiteralNode(type) || ts.isInterfaceDeclaration(type))
    return type.members.flatMap((member) => (member.name !== undefined && (ts.isIdentifier(member.name) || ts.isStringLiteral(member.name)) ? [member.name.text] : []))
  if (ts.isUnionTypeNode(type) || ts.isIntersectionTypeNode(type)) return type.types.flatMap((part) => membersOf(part, source))
  if (ts.isParenthesizedTypeNode(type) || ts.isTypeAliasDeclaration(type)) return membersOf(type.type, source)
  if (ts.isTypeReferenceNode(type) && ts.isIdentifier(type.typeName)) {
    const local = type.typeName.text
    const declaration = source.statements.find((statement) => (ts.isInterfaceDeclaration(statement) || ts.isTypeAliasDeclaration(statement)) && statement.name.text === local)
    return declaration === undefined ? [] : membersOf(declaration, source)
  }
  return []
}

/** The props a component declares through `defineProps`. */
function declaredProps(name: string): string[] {
  const source = scriptOf(name)
  const found: string[] = []
  const visit = (node: ts.Node): void => {
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === 'defineProps' && node.typeArguments?.[0] !== undefined)
      found.push(...membersOf(node.typeArguments[0], source))
    node.forEachChild(visit)
  }
  visit(source)
  return [...new Set(found)]
}

/** The fields of the types a component exports for its callers, such as a legend's entry or a tile's delta. */
function exportedFields(name: string): string[] {
  const source = scriptOf(name)
  const exported = source.statements.filter(
    (statement): statement is ts.InterfaceDeclaration | ts.TypeAliasDeclaration =>
      (ts.isInterfaceDeclaration(statement) || ts.isTypeAliasDeclaration(statement)) && statement.modifiers?.some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword) === true,
  )
  return [...new Set(exported.flatMap((declaration) => membersOf(declaration, source)))]
}

/** The names a catalogue row leaves out, where a name counts when it is a word inside one of the row's code spans, and `modelValue` when one says `v-model`. */
function missingFrom(row: CatalogueRow, names: readonly string[]): string[] {
  const spans = [...row.props.matchAll(/`([^`]*)`/g)].map((span) => span[1]!)
  return names.filter((name) => !spans.some((span) => new RegExp(`\\b${name === 'modelValue' ? 'v-model' : name}\\b`).test(span)))
}

const rows = catalogueRows(catalogue)
const catalogued = rows.map((row) => row.name)

describe('design catalogue', () => {
  it.each(components)('lists %s in components.md', (name) => {
    expect(catalogued).toContain(name)
  })

  it.each(components)('shows %s in the gallery', (name) => {
    expect(specimens).toMatch(new RegExp(`<${SHOWN_THROUGH[name] ?? name}[\\s/>]`))
  })

  it.each(rows.map((row) => [row.name, row] as const))('counts the files that use %s', (name, row) => {
    expect(usesOf(name)).toEqual(row.usedBy)
  })

  it.each(rows.filter((row) => components.includes(row.name)))('names every prop of $name in its row', (row) => {
    expect(missingFrom(row, declaredProps(row.name))).toEqual([])
  })

  it.each(rows.filter((row) => components.includes(row.name)))('names every field of the types $name exports in its row', (row) => {
    expect(missingFrom(row, exportedFields(row.name))).toEqual([])
  })

  it('keeps a component in one place, so no app draws its own copy of a shared one', () => {
    const appCopies = globSync(['src/apps/**/*.vue', 'src/shell/**/*.vue'], { cwd: root }).filter((file) => components.includes(basename(file, '.vue')) && !file.includes('/gallery/'))

    expect(appCopies).toEqual([])
  })

  it('lists only components that exist', () => {
    expect(catalogued.filter((name) => !components.includes(name))).toEqual([])
  })
})
