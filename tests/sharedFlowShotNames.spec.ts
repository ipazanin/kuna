import { readFileSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

import ts from 'typescript'
import { describe, expect, it } from 'vitest'

const SUPPORT = fileURLToPath(new URL('../scripts/support/', import.meta.url))

type FunctionNode = ts.FunctionDeclaration | ts.ArrowFunction | ts.FunctionExpression

/** The names a function binds its `shoot` parameter to, such as `shoot` for `{ shoot, inspect }` and `take` for `{ shoot: take }`. */
function shootNamesOf(helper: FunctionNode): string[] {
  return helper.parameters.flatMap((parameter) => {
    if (ts.isIdentifier(parameter.name)) {
      return parameter.name.text === 'shoot' ? ['shoot'] : []
    }
    if (!ts.isObjectBindingPattern(parameter.name)) {
      return []
    }
    return parameter.name.elements.flatMap((element) => {
      const property = element.propertyName ?? element.name
      return ts.isIdentifier(property) && property.text === 'shoot' && ts.isIdentifier(element.name) ? [element.name.text] : []
    })
  })
}

function isStepCallback(node: ts.Node): boolean {
  return ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === 'step'
}

function isFixedName(argument: ts.Expression): boolean {
  return ts.isStringLiteral(argument) || ts.isNoSubstitutionTemplateLiteral(argument)
}

function parse(sources: Readonly<Record<string, string>>) {
  return Object.entries(sources).map(([file, source]) => ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true))
}

/** How many times each function name is called, in every file together. A flow is handed to the runner and never called, so it counts none. */
function callsByName(files: readonly ts.SourceFile[]): Map<string, number> {
  const calls = new Map<string, number>()
  const visit = (node: ts.Node) => {
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression)) {
      calls.set(node.expression.text, (calls.get(node.expression.text) ?? 0) + 1)
    }
    ts.forEachChild(node, visit)
  }
  files.forEach(visit)
  return calls
}

/**
 * The lines where a function that takes `shoot` and is called from more than one place shoots a name it spells out, so every caller writes the same file.
 * A call inside a `step(...)` callback is a flow's own shot and not a helper's.
 */
export function fixedShotsOfSharedHelpers(sources: Readonly<Record<string, string>>): string[] {
  const files = parse(sources)
  const calls = callsByName(files)
  const found: string[] = []

  const checkHelper = (file: ts.SourceFile, helper: FunctionNode, helperName: string) => {
    const shootNames = shootNamesOf(helper)
    if (shootNames.length === 0 || helper.body === undefined || (calls.get(helperName) ?? 0) < 2) {
      return
    }
    const visit = (node: ts.Node) => {
      if (isStepCallback(node)) {
        return
      }
      if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && shootNames.includes(node.expression.text)) {
        const [argument] = node.arguments
        if (argument !== undefined && isFixedName(argument)) {
          const { line } = file.getLineAndCharacterOfPosition(node.getStart())
          found.push(`${file.fileName}:${line + 1} ${helperName} shoots ${argument.getText()}`)
        }
      }
      ts.forEachChild(node, visit)
    }
    visit(helper.body)
  }

  for (const file of files) {
    const visitDeclarations = (node: ts.Node) => {
      if (ts.isFunctionDeclaration(node) && node.name !== undefined) {
        checkHelper(file, node, node.name.text)
      }
      if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer !== undefined && (ts.isArrowFunction(node.initializer) || ts.isFunctionExpression(node.initializer))) {
        checkHelper(file, node.initializer, node.name.text)
      }
      ts.forEachChild(node, visitDeclarations)
    }
    visitDeclarations(file)
  }
  return found
}

describe('a shared flow step in scripts/support', () => {
  it('shoots the name its caller passes, so two flows using it never write the same file', () => {
    const sources = Object.fromEntries(
      readdirSync(SUPPORT)
        .filter((name) => name.endsWith('.mjs'))
        .map((name) => [`scripts/support/${name}`, readFileSync(`${SUPPORT}${name}`, 'utf8')]),
    )

    expect(fixedShotsOfSharedHelpers(sources)).toEqual([])
  })

  it('is caught when it shoots a fixed name, as allowGoogle did', () => {
    const helper = `
async function allowGoogle(page, press, { shoot, inspect }) {
  await shoot('onboarding-access')
}
export async function firstFlow(page, { press, shoot }) {
  await allowGoogle(page, press, { shoot })
}
export async function secondFlow(page, { press, shoot }) {
  await allowGoogle(page, press, { shoot })
}
`

    expect(fixedShotsOfSharedHelpers({ 'bad.mjs': helper })).toEqual(["bad.mjs:3 allowGoogle shoots 'onboarding-access'"])
  })

  it('is caught when the name is a template with nothing in it and shoot is renamed, as a call in another file counts too', () => {
    const helper = 'export const confirmFolder = async (page, { shoot: take }) => {\n  await take(`onboarding-folder`)\n}\n'
    const caller = 'confirmFolder(page, one)\nconfirmFolder(page, two)\n'

    expect(fixedShotsOfSharedHelpers({ 'bad.mjs': helper, 'caller.mjs': caller })).toEqual(['bad.mjs:2 confirmFolder shoots `onboarding-folder`'])
  })

  it('is not caught when the name comes from the caller, the helper has one caller, or the shot is a flow step of its own', () => {
    const helper = `
async function allowGoogle(page, { shoot }, name) {
  await shoot(\`\${name}-access\`)
}
async function openedOnce(page, shoot) {
  await shoot('opened-once')
}
export function loanSteps({ shoot }) {
  step('table', async () => {
    await shoot('loans-table')
  })
}
allowGoogle(page, one, 'a')
allowGoogle(page, two, 'b')
openedOnce(page, shoot)
`

    expect(fixedShotsOfSharedHelpers({ 'good.mjs': helper })).toEqual([])
  })
})
