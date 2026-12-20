import { readFileSync } from 'node:fs'
import ts from 'typescript'
import { describe, expect, it } from 'vitest'

/** The files that plan a chat card's steps into one write, each reading its book from the records the earlier steps staged. */
const PLANNERS = [
  'src/apps/spending/assistant/operations/spendingOperations.ts',
  'src/apps/investments/assistant/operations/investmentsOperations.ts',
  'src/apps/company/assistant/operations/companyOperations.ts',
]

/** Each place a source declares `book` with `let` or assigns to it, as a line of the source. */
function bookReassignments(source: ts.SourceFile): readonly string[] {
  const found: string[] = []
  const lineOf = (node: ts.Node): string => source.text.split('\n')[source.getLineAndCharacterOfPosition(node.getStart(source)).line]!.trim()
  const isBook = (name: ts.Node): boolean => ts.isIdentifier(name) && name.text === 'book'
  const isAssignment = ({ kind }: ts.BinaryOperatorToken): boolean => kind >= ts.SyntaxKind.FirstAssignment && kind <= ts.SyntaxKind.LastAssignment
  const visit = (node: ts.Node): void => {
    if (ts.isVariableDeclarationList(node) && (node.flags & ts.NodeFlags.Let) !== 0 && node.declarations.some(({ name }) => isBook(name))) found.push(lineOf(node))
    if (ts.isBinaryExpression(node) && isBook(node.left) && isAssignment(node.operatorToken)) found.push(lineOf(node))
    ts.forEachChild(node, visit)
  }
  visit(source)
  return found
}

function parsed(file: string, text: string): ts.SourceFile {
  return ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true)
}

describe('chat card planners', () => {
  it.each(PLANNERS)("%s reads each step's book from the staged records instead of building one by hand", (file) => {
    expect(bookReassignments(parsed(file, readFileSync(file, 'utf8')))).toEqual([])
  })

  it('finds a book a planner keeps with let and builds by hand', () => {
    const planted = parsed('planted.ts', 'function plan(workbook, added) {\n  let book = workbook\n  book = { ...book, labels: [...book.labels, added] }\n  const kept = book\n}\n')

    expect(bookReassignments(planted)).toEqual(['let book = workbook', 'book = { ...book, labels: [...book.labels, added] }'])
  })
})
