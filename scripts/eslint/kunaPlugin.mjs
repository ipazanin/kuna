import { relative } from 'node:path'

import { DATE_PARAMETER, DATE_WORDS } from '../support/dateParameters.mjs'

// Consumes the variants of a class, including arbitrary ones such as `[&_svg]:`, plus a leading ! or minus sign. The
// capture inside a lookahead cannot backtrack, so the pattern after it only ever sees the bare utility.
export const variants = String.raw`^(?=((?:(?:[^:\[\]]|\[(?:[^\[\]]|\[[^\[\]]*\])*\])+:)*!?-?))\1`

/**
 * A rule that refuses what a selector finds, in a script and in a component's template. Each has an id of its own, since
 * flat config replaces no-restricted-syntax rather than merging it, and a baseline list exempts a file from one rule id.
 */
const refusedSyntax = (selectors, message) => ({
  meta: { type: 'problem', schema: [] },
  create(context) {
    const visitors = { [selectors.join(', ')]: (node) => context.report({ node, message }) }
    return context.sourceCode.parserServices.defineTemplateBodyVisitor?.(visitors, visitors) ?? visitors
  },
})

const linkIcon = 'VElement[rawName=/^(?:RouterLink|router-link)$/] VElement[rawName=/^(?:UIcon|u-icon)$/]'

const countLink = 'VElement[rawName=/^(?:CountLink|count-link)$/]'
/** A margin utility in a class string, behind any variant and negative or not, such as `sm:mb-2` or `-ms-1`. */
const marginUtility = String.raw`/(?:^|\s)(?:\S*:)?!?-?m[xytbse]?-/`

const castedBrand = String.raw`[typeName.name=/^(?:Money|AccountMoney|Percent|Share|Decimal)$/]`
const castedAs = (cast) => [`${cast} > TSTypeReference.typeAnnotation${castedBrand}`, `${cast} > *.typeAnnotation TSTypeReference${castedBrand}`]

// A test that casts a literal to a book, or anything to a book through unknown, wherever the book sits in the type. A store
// typed with a book and a null placeholder for one stay allowed, since neither builds a book.
const castThroughUnknown = "TSAsExpression[expression.type='TSAsExpression'][expression.typeAnnotation.type='TSUnknownKeyword']:not([expression.expression.raw='null'])"
const castOfLiteral = 'TSAsExpression[expression.type=/^(?:ObjectExpression|ArrayExpression)$/]'
const bookType = String.raw`TSTypeReference[typeName.name=/(?:Book|Books|Workbook)$/]`
const outsideStore = String.raw`:not(TSTypeReference[typeName.name=/Store$/] ${bookType})`
const castToBook = [castThroughUnknown, castOfLiteral].flatMap((cast) => [`${cast} > ${bookType}.typeAnnotation`, `${cast} > .typeAnnotation ${bookType}${outsideStore}`])

// esquery's regular expressions only read strings, so these read a literal's raw text rather than its value.
const scaleLiteral = String.raw`/^(?:100|10_?000)n?$/`
const scaleConstant = String.raw`/^10_?000n?$/`

/** The text colours of tokens.css, which a figure with a tone takes from the tone instead. */
const textColour = /(?:^|\s)text-(?:highlighted|toned|muted|dimmed|default|inverted|error|success|warning|info|primary)(?:\s|$)/

/** The colours of the two depths and the warning tone, which no amount takes from a class, toned or not. */
const toneColour = /(?:^|\s)text-(?:error|success|warning|positive-soft|negative-soft)(?:\s|$)/

/** Every string a bound class names, in a literal, a template, an array or an object's keys. */
function boundClassStrings(node) {
  if (node === null || typeof node !== 'object') return []
  if (node.type === 'Literal') return typeof node.value === 'string' ? [node.value] : []
  if (node.type === 'TemplateElement') return [node.value.raw]
  if (node.type === 'Property' && node.key.type === 'Identifier' && !node.computed) return [node.key.name, ...boundClassStrings(node.value)]
  return Object.entries(node).flatMap(([key, child]) => (key === 'parent' ? [] : Array.isArray(child) ? child.flatMap(boundClassStrings) : boundClassStrings(child)))
}

/**
 * A MoneyText or AccountMoneyText coloured by a class: red, green, amber or a soft depth on any of them, and any text colour
 * on one with a tone, where the class would override the tone. It reads the plain class and the strings of a bound one.
 */
const moneyToneColours = {
  meta: { type: 'problem', schema: [] },
  create(context) {
    const visitors = {
      VElement(element) {
        if (!/^(?:Account)?MoneyText$/.test(element.rawName)) return
        const attributes = element.startTag.attributes
        const toned = attributes.some((attribute) => (attribute.directive ? attribute.key.argument?.name : attribute.key.name) === 'tone')
        for (const attribute of attributes) {
          const plain = !attribute.directive && attribute.key.name === 'class'
          const bound = attribute.directive && attribute.key.name.name === 'bind' && attribute.key.argument?.name === 'class'
          if (!plain && !bound) continue
          const classes = plain ? [attribute.value?.value ?? ''] : boundClassStrings(attribute.value?.expression ?? null)
          if (classes.some((names) => toneColour.test(names))) {
            context.report({
              node: attribute,
              message: "An amount takes red or green from MoneyText's tone by the kind of figure it is, never from a class: outcome, flow, balance or move.",
            })
          } else if (toned && classes.some((names) => textColour.test(names))) {
            context.report({ node: attribute, message: 'A figure with a tone takes its colour from the tone. Drop the text colour, or drop the tone and say why the figure has no tone.' })
          }
        }
      },
    }
    return context.sourceCode.parserServices.defineTemplateBodyVisitor?.(visitors, {}) ?? {}
  },
}

const selectOrPicker = /^(?:\w*Select(?:Menu)?|\w+Picker|u-select(?:-menu)?)$/
const wideMinWidth = /^min-w-(?:(?:4\d|[5-9]\d|\d{3,})|xs|sm|md|lg|[2-7]?xl)$/
const arbitraryMinWidth = /^min-w-\[(\d+(?:\.\d+)?)(rem|px)\]$/
const formField = /^(?:UFormField|u-form-field)$/
const plainElement = /^[a-z][a-z\d]*$/

/** Whether a min-w utility is 10rem (160px) or more, as a named step such as min-w-48 or as a rem or px value such as min-w-[12rem]. */
function isWideMinWidth(name) {
  const arbitrary = arbitraryMinWidth.exec(name)
  if (arbitrary) return Number(arbitrary[1]) >= (arbitrary[2] === 'rem' ? 10 : 160)
  return wideMinWidth.test(name)
}

/**
 * Whether an element's width is a select's or picker's: the select itself, a UFormField around one, or a plain element
 * whose only element child, slot templates aside, is one. A plain element holding more is a row and keeps its own width.
 */
function setsPickerWidth(element) {
  if (selectOrPicker.test(element.rawName)) return true
  const children = element.children.filter((child) => child.type === 'VElement' && child.rawName !== 'template')
  if (formField.test(element.rawName)) return children.some((child) => selectOrPicker.test(child.rawName))
  return plainElement.test(element.rawName) && children.length === 1 && selectOrPicker.test(children[0].rawName)
}

/**
 * A select or picker, or the field or element around one, with a min-w of 10rem or more on every width. A phone row is
 * narrower than that beside a label, so the floor sits behind sm: and the phone takes min-w-0, as ScenarioPicker's base
 * select does.
 */
const pickerMinWidths = {
  meta: { type: 'problem', schema: [] },
  create(context) {
    const visitors = {
      VElement(element) {
        if (!setsPickerWidth(element)) return
        for (const attribute of element.startTag.attributes) {
          const plain = !attribute.directive && attribute.key.name === 'class'
          const bound = attribute.directive && attribute.key.name.name === 'bind' && attribute.key.argument?.name === 'class'
          if (!plain && !bound) continue
          const classes = plain ? [attribute.value?.value ?? ''] : boundClassStrings(attribute.value?.expression ?? null)
          if (classes.some((names) => utilitiesOf(names).some(({ name, varied }) => !varied && isWideMinWidth(name)))) {
            context.report({
              node: attribute,
              message: 'A select or picker, and the field or element around one, keeps its min width from sm: up and takes min-w-0 on a phone, such as min-w-0 sm:min-w-48, so it fits a phone row.',
            })
          }
        }
      },
    }
    return context.sourceCode.parserServices.defineTemplateBodyVisitor?.(visitors, {}) ?? {}
  },
}

const fixedHeight = /^(?:max-)?h-(?:\d|\[)/
const fullHeight = /^(?:max-)?h-full$/
const scrolls = /^overflow(?:-y)?-(?:auto|scroll)$/
const scrollBoxMessage = 'A list or text keeps to the page scroll. A list shows its first entries with ShowAllButton, and raw text its first lines with ClampedText.'

/** A height in a style block that follows the room there is rather than setting one. */
const roomHeight = /^(?:auto|none|100%|inherit|unset|fit-content|min-content|max-content|var\([^)]*available-height[^)]*\))$/

/** Whether one rule body of a style block sets a height or max-height and scrolls up and down inside it. */
function ruleScrolls(body) {
  const declarations = body.split(';').map((declaration) => declaration.split(':').map((part) => part.trim().toLowerCase()))
  const setsHeight = declarations.some(([property, ...rest]) => /^(?:max-)?height$/.test(property) && !roomHeight.test(rest.join(':').replace(/\s*!important$/, '')))
  const scrollsDown = declarations.some(([property, ...rest]) => (property === 'overflow-y' || property === 'overflow') && /^(?:auto|scroll)$/.test(rest.join(':').split(/\s+/).at(-1) ?? ''))
  return setsHeight && scrollsDown
}

/** Whether an element binds a height or a max-height in its `:style`. */
const bindsHeight = (element) =>
  element?.type === 'VElement' &&
  element.startTag.attributes.some(
    (attribute) =>
      boundAs(attribute, 'style') &&
      attribute.directive &&
      partsOf(attribute.value?.expression ?? null, (part) => part.type === 'Property' && ['height', 'maxHeight', 'max-height'].includes(part.key.name ?? part.key.value)).length > 0,
  )

/**
 * An element held to a set height that scrolls inside it, at any width: max-h-64 with overflow-y-auto in its classes, a rule
 * of a style block with both, or a scrolling element that binds its height in `:style` or fills a parent that does. A list
 * shows its first entries with ShowAllButton and raw text its first lines with ClampedText, so the page keeps one scroll.
 * A height from the room there is, such as a popover's max-h-(--reka-popover-content-available-height), is no set height.
 */
const scrollBoxes = {
  meta: { type: 'problem', schema: [] },
  create(context) {
    const visitors = {
      "VElement[name='style'] > VText"(node) {
        if ([...node.value.matchAll(/\{([^{}]*)\}/g)].some(([, body]) => ruleScrolls(body))) context.report({ node, message: scrollBoxMessage })
      },
      VElement(element) {
        const names = classStringsOf(element).flatMap((classes) => utilitiesOf(classes).map(({ name }) => name))
        if (!names.some((name) => scrolls.test(name))) return
        const boxed = names.some((name) => fixedHeight.test(name)) || bindsHeight(element) || (names.some((name) => fullHeight.test(name)) && bindsHeight(element.parent))
        if (boxed) context.report({ node: element.startTag, message: scrollBoxMessage })
      },
    }
    return context.sourceCode.parserServices.defineDocumentVisitor?.(visitors) ?? {}
  },
}

const drillLink = /^(?:DrillLink|drill-link)$/
const openIcons = new Set(['i-lucide-pencil', 'i-lucide-square-pen'])

/** The elements inside a list item that belong to it once each, leaving out the items of a list nested in it and what a v-for repeats. */
const ownElements = (node) =>
  node.children
    .filter((child) => child.type === 'VElement')
    .flatMap((child) => (child.name === 'li' || child.startTag.attributes.some((attribute) => attribute.directive && attribute.key.name.name === 'for') ? [] : [child, ...ownElements(child)]))

const isFigure = (element) => /^(?:Account)?MoneyText$/.test(element.rawName) || /(?:^|\s)figure(?:\s|$)/.test(attributeValue(element, 'class') ?? '')

/** A DrillLink of kind rows opens a figure's rows, such as a step of a build-up, rather than one record. */
const drillsIntoRows = (element) => attributeValue(element, 'kind') === 'rows'

/** A DrillLink on a row's name, leaving out one inside a sentence, one marked as a record among values, one on a figure and one into a figure's rows, which stay their own links as in a table's cell. */
const namesRecord = (element) =>
  drillLink.test(element.rawName) && attributeOf(element, 'in-prose') === undefined && attributeOf(element, 'marked') === undefined && !ownElements(element).some(isFigure) && !drillsIntoRows(element)

/** A UButton that shows only a pencil, which opens the row's record to edit. */
const opensByIcon = (element) =>
  /^(?:UButton|u-button)$/.test(element.rawName) &&
  openIcons.has(attributeValue(element, 'icon')) &&
  attributeOf(element, 'label') === undefined &&
  !element.children.some((child) => child.type === 'VElement' || child.type === 'VExpressionContainer' || (child.type === 'VText' && child.value.trim() !== ''))

/** A ListRow that opens as a whole, as a link or a button. */
const opensAsWhole = (element) => /^(?:ListRow|list-row)$/.test(element.rawName) && (attributeOf(element, 'to') !== undefined || attributeValue(element, 'as') === 'button')

/**
 * A row that stands for a record and opens it only from one part of it: a link in a plain table row's heading cell, or a
 * list item with one DrillLink on its name or, with no such link, one pencil button. A row with both opens the link's
 * page from anywhere on it while the pencil keeps its dialog. A list item that is itself pressed, whose link is its whole
 * content or that holds a ListRow opening as a whole already opens from anywhere on it.
 */
const recordRows = {
  meta: { type: 'problem', schema: [] },
  create(context) {
    const visitors = {
      "VElement[name='tr'] VElement[name='th']:has(VAttribute[directive=false][key.name='scope'][value.value='row']) VElement[rawName=/^(?:DrillLink|drill-link|RouterLink|router-link)$/]"(node) {
        context.report({
          node,
          message: "A table row that stands for a record is a RecordRow, which opens the record from anywhere on the row. A link in a row's heading cell names the row's record.",
        })
      },
      "VElement[name='li']"(item) {
        if (item.startTag.attributes.some((attribute) => attribute.directive && attribute.key.name.name === 'on')) return
        const children = item.children.filter((child) => child.type === 'VElement')
        if (children.length === 1 && drillLink.test(children[0].rawName)) return
        const elements = ownElements(item)
        if (elements.some(opensAsWhole)) return
        const names = elements.filter(namesRecord)
        const pencils = elements.filter(opensByIcon)
        const way = names.length === 1 ? names[0] : names.length === 0 && pencils.length === 1 ? pencils[0] : null
        if (way === null) return
        context.report({
          node: way,
          message:
            'A list item that stands for a record opens it from anywhere on the row: a RecordRow as="li" with to, whose name stays its link, or a ListRow as="button" for a record that opens in a dialog.',
        })
      },
    }
    return context.sourceCode.parserServices.defineTemplateBodyVisitor?.(visitors, {}) ?? {}
  },
}

const plainSelect = /^(?:USelect|USelectMenu|u-select|u-select-menu)$/
const notSetKey = /^(?:notSet|none|no[A-Z]\w*)$/

/** The attribute of an element by its name, written plain or bound. */
function attributeOf(element, name) {
  return element.startTag.attributes.find((attribute) => (attribute.directive ? attribute.key.name.name === 'bind' && attribute.key.argument?.name === name : attribute.key.name === name))
}

/** The v-model or :model-value a select is bound by. */
const modelOf = (element) =>
  element.startTag.attributes.find(
    (attribute) => attribute.directive && (attribute.key.name.name === 'model' ? attribute.key.argument === null : ['modelValue', 'model-value'].includes(attribute.key.argument?.name)),
  )

/** The nearest UFormField around an element, which shows the field's error when the select itself has none. */
function enclosingFormField(element) {
  for (let parent = element.parent; parent !== null && parent !== undefined; parent = parent.parent) {
    if (parent.type === 'VElement' && formField.test(parent.rawName)) return parent
  }
  return null
}

/** The first choice of a list of items, or of its first group. */
function firstChoice(list) {
  const first = list.elements[0]
  return first?.type === 'ArrayExpression' ? firstChoice(first) : first
}

/** The value of a plain property of an object literal. */
const propertyOf = (object, name) => object.properties.find((property) => property.type === 'Property' && !property.computed && property.key.name === name)?.value

/** Whether a select shows an error itself, through error or a bound colour, or through the UFormField around it. A bound highlight is red only beside a bound colour. */
function showsError(element) {
  if (['error', 'color'].some((name) => attributeOf(element, name)?.directive)) return true
  const field = enclosingFormField(element)
  return field !== null && attributeOf(field, 'error') !== undefined
}

/**
 * A select whose field may stay empty, written without OptionalSelect: a plain select with a clear button, a single bound select
 * with a placeholder and no error to show, or a list whose first choice is a hand-made Not set row. Each keeps its first pick
 * for good, since only OptionalSelect gives the cross and the row for empty together. A deliberate one sits in `allowed`, by
 * file and by its data-testid, its v-model or its row's words, with the reason it may stay.
 */
const optionalSelects = {
  meta: { type: 'problem', schema: [{ type: 'object', properties: { allowed: { type: 'object' } }, additionalProperties: false }] },
  create(context) {
    const file = relative(context.cwd, context.filename)
    const allowed = context.options[0]?.allowed?.[file] ?? {}
    const report = (node, name, message) => {
      if (name === null || allowed[name] === undefined)
        context.report({ node, message: name === null ? message : `${message} If it is deliberate, allow "${name}" in eslint.config.js with its reason.` })
    }
    const nameOf = (element) => {
      const testid = attributeOf(element, 'data-testid')
      if (testid !== undefined && !testid.directive) return testid.value?.value ?? ''
      return context.sourceCode.getText(modelOf(element).value.expression)
    }
    const templateVisitors = {
      VElement(element) {
        if (!plainSelect.test(element.rawName)) return
        const clear = attributeOf(element, 'clear')
        if (clear !== undefined) {
          report(clear, null, 'A select whose field may stay empty is an OptionalSelect, which gives it the cross and the row for empty together.')
          return
        }
        if (attributeOf(element, 'placeholder') === undefined || attributeOf(element, 'multiple') !== undefined || modelOf(element) === undefined) return
        if (showsError(element)) return
        report(
          element.startTag,
          nameOf(element),
          'A select with a placeholder and no error to show lets its field stay empty, but has no way back to empty once picked. Make it an OptionalSelect, or show an error while it is empty.',
        )
      },
    }
    const rowVisitors = {
      ArrayExpression(list) {
        if (list.parent?.type === 'ArrayExpression' && list.parent.elements[0] === list) return
        const first = firstChoice(list)
        if (first?.type !== 'ObjectExpression' || propertyOf(first, 'value') === undefined) return
        const label = propertyOf(first, 'label')
        const key = label?.type === 'MemberExpression' ? label.property.name : label?.type === 'Identifier' ? label.name : null
        if (key === null || key === undefined || !notSetKey.test(key)) return
        report(
          first,
          context.sourceCode.getText(label),
          'A list that starts with a row for empty is an OptionalSelect, which gives the row and the cross together and clears the field to blank, never to a stand-in value.',
        )
      },
    }
    return context.sourceCode.parserServices.defineTemplateBodyVisitor?.({ ...templateVisitors, ...rowVisitors }, rowVisitors) ?? rowVisitors
  },
}

/** A type a worded date comes as: text, maybe missing, or no type at all where the builder's type gives it. */
const isTextType = (annotation) =>
  annotation === undefined ||
  annotation.type === 'TSStringKeyword' ||
  (annotation.type === 'TSUnionType' && annotation.types.every((member) => ['TSStringKeyword', 'TSNullKeyword', 'TSUndefinedKeyword'].includes(member.type)))

/**
 * A words builder's parameter whose name says it takes a date as text, but which tests/croatianSentences.spec.ts would not
 * try with a worded date. A typed date needs no name, since the spec tries every parameter with one.
 */
const dateParameters = {
  meta: { type: 'problem', schema: [] },
  create(context) {
    const check = (builder) => {
      for (const parameter of builder.params) {
        const named = parameter.type === 'AssignmentPattern' ? parameter.left : parameter
        if (named.type !== 'Identifier' || DATE_PARAMETER.test(named.name) || /(?:Number|Count)$/.test(named.name) || !isTextType(named.typeAnnotation?.typeAnnotation)) continue
        if (named.name.split(/(?=[A-Z])/).some((word) => DATE_WORDS.has(word.toLowerCase()))) {
          context.report({
            node: named,
            message: `"${named.name}" takes a worded date, so name it as the Croatian sentences spec looks for one, such as day, month, period or dueDay. A day of the month or a count ends in Number or Count.`,
          })
        }
      }
    }
    return { ArrowFunctionExpression: check, FunctionExpression: check, FunctionDeclaration: check }
  },
}

/**
 * A check's flow that scrolls an element into view and then shoots, with at most a wait or an inspection between. shootAt does
 * both and fails when the element is still off screen, so a shot always shows what it is named for.
 */
const shootAt = {
  meta: { type: 'problem', schema: [] },
  create(context) {
    const calledName = (statement) => {
      const expression = statement.type === 'ExpressionStatement' ? statement.expression : null
      const call = expression?.type === 'AwaitExpression' ? expression.argument : expression
      const callee = call?.type === 'ChainExpression' ? call.expression.callee : call?.type === 'CallExpression' ? call.callee : null
      return callee?.type === 'Identifier' ? callee.name : null
    }
    const check = (block) => {
      block.body.forEach((statement, at) => {
        if (statement.type !== 'ExpressionStatement' || !context.sourceCode.getText(statement).includes('scrollIntoView')) return
        const next = block.body.slice(at + 1).find((later) => !['delay', 'inspect'].includes(calledName(later)))
        if (next !== undefined && calledName(next) === 'shoot') {
          context.report({ node: statement, message: 'Scroll to what a shot is taken for with shootAt from scripts/support/flowHelpers.mjs, which fails when it is still off screen.' })
        }
      })
    }
    return { BlockStatement: check, Program: check }
  },
}

/** The icons of the four tones, as `TONE_ICONS` in src/shared/ui/toneText.ts names them. */
const toneIcons = new Set(['i-lucide-triangle-alert', 'i-lucide-circle-alert', 'i-lucide-circle-check', 'i-lucide-info'])
const wordTags = new Set(['span', 'strong', 'em', 'b', 'a', 'DrillLink'])

/** Whether an expression names a tone's icon, as a string or through TONE_ICONS. */
function namesToneIcon(node) {
  if (node === null || typeof node !== 'object') return false
  if (node.type === 'Literal' && toneIcons.has(node.value)) return true
  if (node.type === 'Identifier' && node.name === 'TONE_ICONS') return true
  return Object.entries(node).some(([key, child]) => key !== 'parent' && (Array.isArray(child) ? child.some(namesToneIcon) : namesToneIcon(child)))
}

/** A UIcon of a tone with words after it, which is a NoteLine. A mark beside a figure with only a screen reader's words after it stays. */
const isCard = (node) => node?.type === 'VElement' && /^(?:AppCard|app-card)$/.test(node.rawName)
const emptyTest = /\.(?:length|size)\s*===\s*0\b|!\s*[\w$.?]+\.(?:length|size)\b/
const someTest = /\.(?:length|size)\s*>\s*0\b/

/** A line in a card body, or in a div or template of it that only picks between the line and what replaces it, that shows while a list is empty, as its own condition or as the v-else of a list shown while it has rows. */
const emptyLines = {
  meta: { type: 'problem', schema: [] },
  create(context) {
    const branchOf = (element) => element.startTag.attributes.find((attribute) => attribute.directive && ['if', 'else-if', 'else'].includes(attribute.key.name.name))?.key.name.name
    const holdsOneChoice = (wrapper) => {
      const branches = wrapper.children.filter((node) => node.type === 'VElement').map(branchOf)
      return branches.every((branch) => branch !== undefined) && branches.filter((branch) => branch === 'if').length === 1
    }
    const inCardBody = (element) => isCard(element.parent) || (/^(?:div|template)$/.test(element.parent?.name ?? '') && isCard(element.parent.parent) && holdsOneChoice(element.parent))
    const conditionText = (element, names) => {
      const condition = element.startTag.attributes.find((attribute) => attribute.directive && names.includes(attribute.key.name.name))
      return condition?.value?.expression ? context.sourceCode.getText(condition.value.expression) : null
    }
    const previousElement = (element) => {
      const siblings = element.parent.children
      return siblings.slice(0, siblings.indexOf(element)).findLast((node) => node.type === 'VElement')
    }
    const visitors = {
      "VElement[name='p']"(element) {
        if (!inCardBody(element)) return
        const own = conditionText(element, ['if', 'else-if'])
        const afterList = element.startTag.attributes.some((attribute) => attribute.directive && attribute.key.name.name === 'else') ? previousElement(element) : undefined
        const listTest = afterList === undefined ? null : conditionText(afterList, ['if'])
        if ((own !== null && emptyTest.test(own)) || (listTest !== null && someTest.test(listTest))) {
          context.report({
            node: element.startTag,
            message: "An empty list in a card shows its one quiet line through EmptyState with line, so every card's empty line sits at the card's body padding.",
          })
        }
      },
    }
    return context.sourceCode.parserServices.defineTemplateBodyVisitor?.(visitors, {}) ?? {}
  },
}

const slotOf = (element) => element.startTag.attributes.find((attribute) => attribute.directive && attribute.key.name.name === 'slot')
const branchOf = (element) => element.startTag.attributes.find((attribute) => attribute.directive && ['if', 'else-if', 'else'].includes(attribute.key.name.name))?.key.name.name
const namedSlot = (element) => element.name === 'template' && slotOf(element) !== undefined && slotOf(element).key.argument?.name !== 'default'
const topSpace = /^-?(?:p|pt|py|m|mt|my)-(?!0$|auto$)/

/**
 * The elements a card body can open with: its first element, each branch of a v-if chain there, the element after a chain
 * that may show nothing, and the same inside a plain template.
 */
function openingElements(children) {
  const openers = []
  for (const element of children.filter((node) => node.type === 'VElement' && !namedSlot(node))) {
    const branch = branchOf(element)
    openers.push(...(element.name === 'template' ? openingElements(element.children) : [element]))
    if (branch === undefined || branch === 'else') break
  }
  return openers
}

/**
 * A top padding or margin on the element a card's body opens with, since AppCard puts the one gap between its header and its body.
 * It reads cards with a header, through a title or a header slot, and the plain and bound class of each element the body can open with.
 */
const cardBodyGaps = {
  meta: { type: 'problem', schema: [] },
  create(context) {
    const visitors = {
      VElement(card) {
        if (!isCard(card)) return
        const titled = card.startTag.attributes.some((attribute) =>
          attribute.directive ? attribute.key.name.name === 'bind' && attribute.key.argument?.name === 'title' : attribute.key.name === 'title',
        )
        const slots = card.children.filter((node) => node.type === 'VElement' && node.name === 'template' && slotOf(node) !== undefined)
        if (!titled && !slots.some((template) => slotOf(template).key.argument?.name === 'header')) return
        const body = slots.find((template) => slotOf(template).key.argument?.name === 'default')?.children ?? card.children
        for (const opener of openingElements(body)) {
          for (const attribute of opener.startTag.attributes) {
            const plain = !attribute.directive && attribute.key.name === 'class'
            if (!plain && !(attribute.directive && attribute.key.name.name === 'bind' && attribute.key.argument?.name === 'class')) continue
            const classes = plain ? [attribute.value?.value ?? ''] : boundClassStrings(attribute.value?.expression ?? null)
            if (classes.some((names) => utilitiesOf(names).some(({ name }) => topSpace.test(name)))) {
              context.report({
                node: attribute,
                message:
                  "AppCard puts the one gap between a card's header and its body, so the element the body opens with takes no top padding or margin of its own and every card's body starts alike. Use px-*, pb-* or mb-* instead.",
              })
            }
          }
        }
      },
    }
    return context.sourceCode.parserServices.defineTemplateBodyVisitor?.(visitors, {}) ?? {}
  },
}

const holdsFigureTable = (element) => element.children.some((child) => child.type === 'VElement' && (/^(?:FigureTable|figure-table)$/.test(child.rawName) || holdsFigureTable(child)))

/**
 * A max-w-* on an AppCard that holds a FigureTable, in its plain or bound class, since a card of figures takes the width of
 * its row and the visual check stops at 1440 px, where such a cap may not show yet.
 */
const cardWidths = {
  meta: { type: 'problem', schema: [] },
  create(context) {
    const visitors = {
      VElement(card) {
        if (!isCard(card) || !holdsFigureTable(card)) return
        for (const attribute of card.startTag.attributes) {
          const plain = !attribute.directive && attribute.key.name === 'class'
          if (!plain && !(attribute.directive && attribute.key.name.name === 'bind' && attribute.key.argument?.name === 'class')) continue
          const classes = plain ? [attribute.value?.value ?? ''] : boundClassStrings(attribute.value?.expression ?? null)
          if (classes.some((names) => utilitiesOf(names).some(({ name }) => /^max-w-(?!full$|none$)/.test(name)))) {
            context.report({
              node: attribute,
              message: 'A card that holds a FigureTable takes the width of its row, so its class sets no max-w-*. Only reading text and forms keep a measure.',
            })
          }
        }
      },
    }
    return context.sourceCode.parserServices.defineTemplateBodyVisitor?.(visitors, {}) ?? {}
  },
}

/** The warning triangle and the error circle, which an alert, a toast or a mark of either tone takes from TONE_ICONS instead. */
const alertIcons = new Set(['i-lucide-triangle-alert', 'i-lucide-circle-alert'])
const alertTones = ['error', 'warning']

/** The parts of an expression that pass a test, through every branch of a condition, an array or an object. */
function partsOf(node, test) {
  if (node === null || typeof node !== 'object') return []
  if (test(node)) return [node]
  return Object.entries(node).flatMap(([key, child]) => (key === 'parent' ? [] : Array.isArray(child) ? child.flatMap((part) => partsOf(part, test)) : partsOf(child, test)))
}

/** The error and warning colours an expression names as strings. */
const coloursOf = (node) => [...new Set(partsOf(node, (part) => part.type === 'Literal' && alertTones.includes(part.value)).map((literal) => literal.value))]

/** The tones whose icon an expression takes from TONE_ICONS. */
const iconTonesOf = (node) =>
  partsOf(node, (part) => part.type === 'MemberExpression' && part.object.type === 'Identifier' && part.object.name === 'TONE_ICONS').map((member) =>
    member.computed ? member.property.value : member.property.name,
  )

/** Whether an expression spells the triangle or the circle by name. */
const spellsAlertIcon = (node) => partsOf(node, (part) => part.type === 'Literal' && alertIcons.has(part.value)).length > 0

const toneIconsMessage = 'An error shows TONE_ICONS.error, the circle, and a warning TONE_ICONS.warning, the triangle, so the icon always matches the colour.'

/** The props that colour an icon beside them: Nuxt UI's `color`, NoteLine's `tone` and KpiTile's `icon-tone`. */
const colourProps = ['color', 'tone', 'icon-tone', 'iconTone']

/**
 * An error or warning colour beside the other tone's icon, or beside the triangle or the circle spelt by name rather than taken
 * from TONE_ICONS. It reads a template element's `color`, `tone` or `icon-tone` and a UIcon's text colour against its `icon` or
 * `name`, and any object with an `icon` and one of those colours, such as a toast's. A colour a condition picks between the two is not judged.
 */
const toneIconPairs = {
  meta: { type: 'problem', schema: [] },
  create(context) {
    const judge = (node, colours, icon) => {
      if (colours.length !== 1) return
      if (spellsAlertIcon(icon) || iconTonesOf(icon).some((tone) => alertTones.includes(tone) && tone !== colours[0])) context.report({ node, message: toneIconsMessage })
    }
    const attributeNamed = (element, name) => element.startTag.attributes.find((attribute) => (attribute.directive ? attribute.key.argument?.name : attribute.key.name) === name)
    // A plain attribute's value is a VLiteral, which the expression helpers read as a string like any literal.
    const valueOf = (attribute) => (attribute === undefined ? null : attribute.directive ? (attribute.value?.expression ?? null) : { type: 'Literal', value: attribute.value?.value })
    const elementColours = (element) => {
      if (element.rawName !== 'UIcon') return [...new Set(colourProps.flatMap((name) => coloursOf(valueOf(attributeNamed(element, name)))))]
      const classes = attributeNamed(element, 'class')
      return classes === undefined || classes.directive ? [] : alertTones.filter((tone) => new RegExp(String.raw`(?:^|\s)text-${tone}(?:\s|$)`).test(classes.value?.value ?? ''))
    }
    const objectVisitor = (object) => {
      const property = (name) => object.properties.find((part) => part.type === 'Property' && !part.computed && (part.key.name ?? part.key.value) === name)
      const icon = property('icon')
      if (icon !== undefined) judge(icon, [...new Set(colourProps.flatMap((name) => coloursOf(property(name)?.value ?? null)))], icon.value)
    }
    const templateVisitors = {
      VElement(element) {
        const icon = attributeNamed(element, element.rawName === 'UIcon' ? 'name' : 'icon')
        if (icon !== undefined) judge(icon, elementColours(element), valueOf(icon))
      },
      ObjectExpression: objectVisitor,
    }
    return context.sourceCode.parserServices.defineTemplateBodyVisitor?.(templateVisitors, { ObjectExpression: objectVisitor }) ?? { ObjectExpression: objectVisitor }
  },
}

const noteLines = {
  meta: { type: 'problem', schema: [] },
  create(context) {
    const visitors = {
      VElement(element) {
        if (element.rawName !== 'UIcon') return
        const name = element.startTag.attributes.find((attribute) => (attribute.directive ? attribute.key.argument?.name : attribute.key.name) === 'name')
        if (name === undefined || !(name.directive ? namesToneIcon(name.value?.expression ?? null) : toneIcons.has(name.value?.value))) return
        const siblings = element.parent.children
        const next = siblings.slice(siblings.indexOf(element) + 1).find((node) => !(node.type === 'VText' && node.value.trim() === ''))
        if (next === undefined) return
        const spoken =
          next.type === 'VElement' &&
          next.startTag.attributes.some((attribute) => !attribute.directive && attribute.key.name === 'class' && /(?:^|\s)sr-only(?:\s|$)/.test(attribute.value?.value ?? ''))
        const words = next.type === 'VText' || next.type === 'VExpressionContainer' || (next.type === 'VElement' && wordTags.has(next.rawName) && !spoken)
        if (words) {
          context.report({
            node: element,
            message:
              "An icon of a tone before words is a NoteLine, which keeps the icon, its size and its gap alike everywhere. Only a mark with no words beside it, such as ComparedFigure's, draws the icon itself.",
          })
        }
      },
    }
    return context.sourceCode.parserServices.defineTemplateBodyVisitor?.(visitors, {}) ?? {}
  },
}

/** The value an attribute of a template element is given, written plain or bound to a string, or undefined for one it lacks or binds otherwise. */
function attributeValue(element, name) {
  for (const attribute of element.startTag.attributes) {
    if (!attribute.directive && attribute.key.rawName === name) return attribute.value?.value ?? ''
    if (attribute.directive && attribute.key.name.name === 'bind' && attribute.key.argument?.rawName === name) {
      const expression = attribute.value?.expression
      return expression?.type === 'Literal' && typeof expression.value === 'string' ? expression.value : null
    }
  }
  return undefined
}

/** A link UButton with an arrow, which is a card's All link and stays neutral beside the card's words. */
const allLinks = {
  meta: { type: 'problem', schema: [] },
  create(context) {
    const visitors = {
      VElement(element) {
        if (!/^(?:UButton|u-button)$/.test(element.rawName) || attributeValue(element, 'variant') !== 'link') return
        const arrowed = ['icon', 'trailing-icon', 'trailingIcon', 'leading-icon', 'leadingIcon'].some((name) => attributeValue(element, name) === 'i-lucide-arrow-right')
        if (arrowed && attributeValue(element, 'color') !== 'neutral') {
          context.report({ node: element, message: 'A link with an arrow, such as a card\'s All link, is color="neutral", so it reads as a way on rather than an action in the accent.' })
        }
      },
    }
    return context.sourceCode.parserServices.defineTemplateBodyVisitor?.(visitors, {}) ?? {}
  },
}

/** Whether the element is the `#actions` template of a PageHeader, or of a DetailsPage, which hands it to its PageHeader. */
const isPageHeaderActions = (element) =>
  element.rawName === 'template' &&
  /^(?:PageHeader|page-header|DetailsPage|details-page)$/.test(element.parent?.rawName ?? '') &&
  element.startTag.attributes.some((attribute) => attribute.directive && attribute.key.name.name === 'slot' && attribute.key.argument?.name === 'actions')

/** A size, written or bound, on anything inside a page header's actions. */
const pageHeaderActions = {
  meta: { type: 'problem', schema: [] },
  create(context) {
    const visitors = {
      VAttribute(attribute) {
        const sized = attribute.directive ? attribute.key.name.name === 'bind' && attribute.key.argument?.name === 'size' : attribute.key.name === 'size'
        if (!sized) return
        for (let element = attribute.parent.parent.parent; element?.type === 'VElement'; element = element.parent) {
          if (isPageHeaderActions(element)) {
            context.report({
              node: attribute,
              message:
                "A page header's actions, on a PageHeader or a DetailsPage, take the default size on every screen, so each page leads with buttons of one height. Size sm is for a card's actions.",
            })
            return
          }
        }
      },
    }
    return context.sourceCode.parserServices.defineTemplateBodyVisitor?.(visitors, {}) ?? {}
  },
}

const typeSizes = new Set(['text-xs', 'text-sm'])
const typeInks = new Set(['text-muted', 'text-toned', 'text-highlighted', 'text-default', 'text-dimmed'])
const rawSize = /^text-(?:xs|sm|base|lg|[2-9]?xl|title|figure-[a-z]+)$/
const typeRolesMessage =
  'Text takes its size and ink from a type-* role, such as type-caption or type-aside, never from text-xs or text-sm with a colour, and a role never takes a size or an ink beside it.'
const typeSizeMessage = 'Text takes its size from a type-* role, such as type-caption or type-body, or from its parent. text-xs and text-sm stay inside the components of src/shared/ui.'

/** The utilities of a class string, each without its variants or important mark, and whether it had a variant. */
const utilitiesOf = (names) =>
  names
    .split(/\s+/)
    .filter(Boolean)
    .map((name) => {
      const bare = name.replace(new RegExp(variants), '')
      return { name: bare.replace(/^!|!$/g, ''), varied: bare !== name }
    })

/**
 * Text that sets its size and ink by hand beside the roles, or a role with a size or an ink beside it. It reads an element's
 * class and bound class together, so a size in one and an ink in the other is one pair, and each string of a ui binding
 * or an h() class on its own. An ink behind a variant, such as group-hover:text-toned, changes a role's ink and stays. With
 * sizes set, a size alone is refused too.
 */
const typeRoles = {
  meta: { type: 'problem', schema: [{ type: 'object', properties: { sizes: { type: 'boolean' } }, additionalProperties: false }] },
  create(context) {
    const sizes = context.options[0]?.sizes === true
    const check = (node, strings) => {
      const utilities = strings.flatMap(utilitiesOf)
      const sized = utilities.some(({ name }) => typeSizes.has(name))
      const inked = utilities.some(({ name, varied }) => typeInks.has(name) && !varied)
      const role = utilities.some(({ name }) => name.startsWith('type-'))
      if ((sized && inked) || (role && (inked || utilities.some(({ name }) => rawSize.test(name))))) context.report({ node, message: typeRolesMessage })
      else if (sizes && sized) context.report({ node, message: typeSizeMessage })
    }
    const attributeName = (attribute) => (attribute.directive ? (attribute.key.name.name === 'bind' ? attribute.key.argument?.name : undefined) : attribute.key.name)
    const template = {
      VElement(element) {
        const classes = element.startTag.attributes.filter((attribute) => attributeName(attribute) === 'class')
        if (classes.length > 0)
          check(
            classes[0],
            classes.flatMap((attribute) => (attribute.directive ? boundClassStrings(attribute.value?.expression ?? null) : [attribute.value?.value ?? ''])),
          )
        for (const attribute of element.startTag.attributes.filter((candidate) => candidate.directive && attributeName(candidate) === 'ui')) {
          for (const names of boundClassStrings(attribute.value?.expression ?? null)) check(attribute, [names])
        }
      },
    }
    const script = {
      "CallExpression[callee.name='h'] > ObjectExpression > Property[key.name='class']"(property) {
        check(property, boundClassStrings(property.value))
      },
    }
    return context.sourceCode.parserServices.defineTemplateBodyVisitor?.(template, script) ?? script
  },
}

const DATE_LABELS = new Set(['monthLabel', 'shortMonthLabel', 'dayLabel', 'dayInTextLabel', 'recentDayLabel'])
const SPAN_DASH = new Set(['–', ' – '])
const FROM_TO = /^ (?:to|do) $/
const spanMessage = 'Two dates joined by a dash name the year twice. Word a run of months with monthRangeLabel and a run of days with dayRangeLabel or dayRunInText.'
const isDateLabel = (node) => node.type === 'CallExpression' && node.callee.type === 'Identifier' && DATE_LABELS.has(node.callee.name)
const fromToMessage = 'A "from X to Y" span of two dates names a shared year twice. Word it with daySpanInText, or monthSpanInText for months.'
const isNamedDate = (node) => node.type === 'Identifier' && DATE_PARAMETER.test(node.name)

/**
 * A span of two dates built by hand: two date labels, or two parameters named as worded dates, on either side of an en dash,
 * in a template or an array joined by one. Also "from X to Y" and "od X do Y" around two date labels or two named dates.
 */
const dateSpans = {
  meta: { type: 'problem', schema: [] },
  create(context) {
    const script = {
      TemplateLiteral(node) {
        node.quasis.slice(1, -1).forEach((quasi, index) => {
          const [before, after] = [node.expressions[index], node.expressions[index + 1]]
          if (!SPAN_DASH.has(quasi.value.cooked) || before === undefined || after === undefined) return
          if ((isDateLabel(before) && isDateLabel(after)) || (isNamedDate(before) && isNamedDate(after))) context.report({ node: quasi, message: spanMessage })
        })
        node.quasis.slice(1, -1).forEach((quasi, index) => {
          const [before, after] = [node.expressions[index], node.expressions[index + 1]]
          if (!FROM_TO.test(quasi.value.cooked) || before === undefined || after === undefined) return
          if (!/(?:^|[\s(])(?:from|od)\s$/i.test(node.quasis[index].value.cooked)) return
          if ((isDateLabel(before) && isDateLabel(after)) || (isNamedDate(before) && isNamedDate(after))) context.report({ node: quasi, message: fromToMessage })
        })
      },
      "CallExpression[callee.property.name='join'][callee.object.type='ArrayExpression']"(node) {
        const [separator] = node.arguments
        if (separator?.type === 'Literal' && SPAN_DASH.has(separator.value) && node.callee.object.elements.filter((element) => element !== null && isDateLabel(element)).length >= 2) {
          context.report({ node, message: spanMessage })
        }
      },
    }
    return context.sourceCode.parserServices.defineTemplateBodyVisitor?.({}, script) ?? script
  },
}

const factoryMessage = 'A record factory refuses by throwing, so call it inside refusalOr and word what it refuses. Outside it, a refusal reaches the person as an unworded error.'

/** The import a name in scope resolves to, or null for a local one. */
function importOf(context, node) {
  for (let scope = context.sourceCode.getScope(node); scope !== null; scope = scope.upper) {
    const variable = scope.set.get(node.name)
    if (variable !== undefined) return variable.defs[0]?.type === 'ImportBinding' ? variable.defs[0].parent.source.value : null
  }
  return null
}

/**
 * Refuses a call to a record factory outside the function refusalOr runs: a codec's make, which takes the fields and an id, and
 * an editor's `...OfFields` maker from a reading module.
 */
const recordFactories = {
  meta: { type: 'problem', schema: [] },
  create(context) {
    const report = (node) => {
      const guarded = context.sourceCode.getAncestors(node).some((ancestor) => ancestor.type === 'CallExpression' && ancestor.callee.type === 'Identifier' && ancestor.callee.name === 'refusalOr')
      if (!guarded) context.report({ node, message: factoryMessage })
    }
    return {
      "CallExpression[arguments.length=2]:matches([callee.property.name='make'], [callee.name='make'])": report,
      'CallExpression[callee.type="Identifier"][callee.name=/OfFields$/]'(node) {
        if (/Reading$/.test(importOf(context, node.callee) ?? '')) report(node)
      },
    }
  },
}

const virtualTableMessage =
  "A table that renders only the rows near the window gives every column but one a set width, with a w-* class on its header cell. Widths read from the rows on screen change a row's height as other rows render, and the frame measures and renders again without end."

const fixedLayoutMessage =
  "A table that renders only the rows near the window lays out its columns from the header's widths alone: FigureTable's `fixed`, or `table-fixed` beside a width on the table, through `ui.base` on a UTable. Laid out from the rows, a column's width changes with the rows on screen and the columns jump as it scrolls."

const zeroWidthMessage =
  'A header cell of a table that renders only the rows near the window takes the width of what its cells hold, not w-0. A fixed layout gives a w-0 column no room, and its control spills into the next column.'

const setWidth = (strings) => strings.flatMap(utilitiesOf).some(({ name }) => /^w-(?:\d|px$|\[)/.test(name))

const zeroWidth = (strings) => strings.flatMap(utilitiesOf).some(({ name }) => name === 'w-0')

/** Classes that lay a table out from its header's widths at every container width: `table-fixed` and a width, since a table of auto width ignores a fixed layout. */
const fixedLayout = (strings) => {
  const plain = strings.flatMap(utilitiesOf).filter(({ varied }) => !varied)
  return plain.some(({ name }) => name === 'table-fixed') && plain.some(({ name }) => /^w-(?!auto$)/.test(name))
}

/** Whether the element has the attribute, other than bound to the literal false. */
const switchedOn = (element, name) => {
  const attribute = element.startTag.attributes.find((candidate) => boundAs(candidate, name))
  return attribute !== undefined && !(attribute.directive && attribute.value?.expression?.type === 'Literal' && attribute.value.expression.value === false)
}

const elementsUnder = (element) => element.children.filter((child) => child.type === 'VElement').flatMap((child) => [child, ...elementsUnder(child)])

const boundAs = (attribute, name) => (attribute.directive ? attribute.key.name.name === 'bind' && attribute.key.argument?.name === name : attribute.key.name === name)

const classStringsOf = (element) =>
  element.startTag.attributes
    .filter((attribute) => boundAs(attribute, 'class'))
    .flatMap((attribute) => (attribute.directive ? boundClassStrings(attribute.value?.expression ?? null) : [attribute.value?.value ?? '']))

/** The value an object literal gives `name`, or undefined for anything else. */
const valueIn = (node, name) => (node?.type === 'ObjectExpression' ? propertyOf(node, name) : undefined)

/**
 * A virtual table whose header cells leave more than one column without a set width, give one w-0, or that is not laid out
 * fixed: a native table with rows bound to useVirtualRows' `measure`, or a UTable with `virtualize`, whose columns'
 * `meta.class.th` are read from the script.
 */
const virtualTableWidths = {
  meta: { type: 'problem', schema: [] },
  create(context) {
    const columnHeads = []
    const script = {
      ObjectExpression(object) {
        if (valueIn(object, 'id') === undefined || !['header', 'cell', 'accessorKey', 'accessorFn'].some((name) => valueIn(object, name) !== undefined)) return
        let head = valueIn(valueIn(valueIn(object, 'meta'), 'class'), 'th') ?? null
        if (head?.type === 'Identifier') {
          let scope = context.sourceCode.getScope(object)
          while (scope !== null && !scope.set.has(head.name)) scope = scope.upper
          head = scope?.set.get(head.name)?.defs[0]?.node.init ?? null
        }
        columnHeads.push(boundClassStrings(head))
      },
    }
    const template = {
      VElement(element) {
        const check = (heads, laidOutFixed) => {
          if (heads.filter((strings) => !setWidth(strings)).length > 1) context.report({ node: element, message: virtualTableMessage })
          if (heads.some(zeroWidth)) context.report({ node: element, message: zeroWidthMessage })
          if (!laidOutFixed) context.report({ node: element, message: fixedLayoutMessage })
        }
        if (/^(?:UTable|u-table)$/.test(element.rawName)) {
          if (!switchedOn(element, 'virtualize')) return
          const ui = element.startTag.attributes.find((attribute) => attribute.directive && boundAs(attribute, 'ui'))
          check(columnHeads, fixedLayout(boundClassStrings(valueIn(ui?.value?.expression, 'base') ?? null)))
          return
        }
        if (element.name !== 'table' && element.rawName !== 'FigureTable') return
        const inside = elementsUnder(element)
        const measured = inside.some((child) =>
          child.startTag.attributes.some(
            (attribute) => boundAs(attribute, 'ref') && attribute.directive && attribute.value?.expression?.type === 'Identifier' && attribute.value.expression.name === 'measure',
          ),
        )
        if (!measured) return
        const heads = inside.filter((child) => child.name === 'thead').flatMap((head) => elementsUnder(head).filter((cell) => cell.name === 'th'))
        check(heads.map(classStringsOf), element.rawName === 'FigureTable' ? switchedOn(element, 'fixed') : fixedLayout(classStringsOf(element)))
      },
    }
    return context.sourceCode.parserServices.defineTemplateBodyVisitor?.(template, script) ?? script
  },
}

const phoneHeightUndone = /^max-sm:(?:-m[ytb]-|min-h-0$)/

const lineLinkProps = ['in-cell', 'inCell', 'in-prose', 'inProse']

const figureTable = (element) =>
  /^(?:FigureTable|figure-table|RecordRow|record-row)$/.test(element.rawName) || (element.name === 'table' && classStringsOf(element).some((classes) => classes.split(/\s+/).includes('data-table')))

/** Whether the element sits in a cell of a table of figures. A grid drawn as a table, such as a calendar of tiles, sizes its own cells. */
const inFigureCell = (element) => {
  let inCell = false
  for (let parent = element.parent; parent?.type === 'VElement'; parent = parent.parent) {
    if (parent.name === 'td' || parent.name === 'th') inCell = true
    if (inCell && figureTable(parent)) return true
  }
  return false
}

/** A DrillLink that takes back its phone height by hand, with a negative block margin or min-h-0 behind max-sm:, or sits in a cell of a table of figures without in-cell or in-prose. */
const drillLinkCells = {
  meta: { type: 'problem', schema: [] },
  create(context) {
    const visitors = {
      VElement(element) {
        if (!drillLink.test(element.rawName)) return
        const names = classStringsOf(element).flatMap((classes) => classes.split(/\s+/))
        const onItsLine = element.startTag.attributes.some(
          (attribute) =>
            lineLinkProps.some((name) => boundAs(attribute, name)) && !(attribute.directive && attribute.value?.expression?.type === 'Literal' && attribute.value.expression.value === false),
        )
        if (names.some((name) => phoneHeightUndone.test(name)) || (inFigureCell(element) && !onItsLine)) {
          context.report({
            node: element,
            message: "A link on a line among others, such as a name in a table cell, takes DrillLink's in-cell, which keeps its 44 px tap area on a phone and its line the text's height.",
          })
        }
      },
    }
    return context.sourceCode.parserServices.defineTemplateBodyVisitor?.(visitors, {}) ?? {}
  },
}

const patternNames = (pattern) => {
  switch (pattern?.type) {
    case 'Identifier':
      return [pattern.name]
    case 'ObjectPattern':
      return pattern.properties.flatMap((property) => patternNames(property.type === 'RestElement' ? property.argument : property.value))
    case 'ArrayPattern':
      return pattern.elements.flatMap(patternNames)
    case 'RestElement':
      return patternNames(pattern.argument)
    case 'AssignmentPattern':
      return patternNames(pattern.left)
    default:
      return []
  }
}

function* nodesIn(node, visitorKeys) {
  yield node
  for (const key of visitorKeys[node.type] ?? []) {
    const child = node[key]
    for (const each of Array.isArray(child) ? child : [child]) if (typeof each?.type === 'string') yield* nodesIn(each, visitorKeys)
  }
}

/** The names a function declares for itself: its parameters, and every variable, function and caught error inside it. */
const namesDeclaredIn = (fill, nodes) =>
  new Set([
    ...fill.params.flatMap(patternNames),
    ...nodes.flatMap((node) => {
      if (node.type === 'VariableDeclarator') return patternNames(node.id)
      if (node.type === 'CatchClause') return patternNames(node.param)
      if (/Function/.test(node.type)) return [...(node.id === null || node.id === undefined ? [] : [node.id.name]), ...node.params.flatMap(patternNames)]
      return []
    }),
  ])

const rootOf = (target) => {
  let root = target
  while (['MemberExpression', 'TSNonNullExpression', 'ChainExpression', 'TSAsExpression'].includes(root.type)) root = root.type === 'MemberExpression' ? root.object : root.expression
  return root
}

const isObjectAssign = (node) => node.type === 'CallExpression' && node.callee.type === 'MemberExpression' && node.callee.object.name === 'Object' && node.callee.property.name === 'assign'

/**
 * The fill an edit page hands useEditPageForm, and every function of the file it calls, which only read. A sync calls the fill to
 * see whether the record changed, so a fill that sets page state would change the page on every sync of an untouched form.
 */
const editPageFills = {
  meta: { type: 'problem', schema: [] },
  create(context) {
    const visitorKeys = context.sourceCode.visitorKeys
    const functions = new Map()
    const check = (fill, seen) => {
      if (seen.has(fill)) return
      seen.add(fill)
      const nodes = [...nodesIn(fill.body, visitorKeys)]
      const own = namesDeclaredIn(fill, nodes)
      const outside = (target) => {
        const root = rootOf(target)
        return root.type !== 'Identifier' || !own.has(root.name)
      }
      for (const node of nodes) {
        const sets =
          (node.type === 'AssignmentExpression' && outside(node.left)) ||
          (node.type === 'UpdateExpression' && outside(node.argument)) ||
          (isObjectAssign(node) && node.arguments.length > 0 && outside(node.arguments[0]))
        if (sets) {
          context.report({
            node,
            message:
              "An edit page's fill only reads, since a sync calls it to see whether the record changed. State the page starts over for each address goes in a watch of the address, and state that follows each fill in a watch of opened.",
          })
        }
        if (node.type === 'CallExpression' && node.callee.type === 'Identifier' && functions.has(node.callee.name)) check(functions.get(node.callee.name), seen)
      }
    }
    return {
      Program(program) {
        for (const statement of program.body) {
          const declared = statement.type === 'ExportNamedDeclaration' ? statement.declaration : statement
          if (declared?.type === 'FunctionDeclaration' && declared.id !== null) functions.set(declared.id.name, declared)
          if (declared?.type !== 'VariableDeclaration') continue
          for (const declarator of declared.declarations) {
            if (declarator.id.type === 'Identifier' && /^(?:Arrow)?Function/.test(declarator.init?.type ?? '')) functions.set(declarator.id.name, declarator.init)
          }
        }
      },
      "CallExpression[callee.name='useEditPageForm'] > ObjectExpression.arguments > Property[key.name='fill']"(property) {
        const fill = property.value.type === 'Identifier' ? functions.get(property.value.name) : property.value
        if (fill !== undefined && /Function/.test(fill.type)) check(fill, new Set())
      },
    }
  },
}

/**
 * A page that renders an edit page and holds its own record, its own opened fields or the fields it started from. useEditPageForm
 * holds all three, and fills again when a sync changes an untouched record.
 */
const editPageState = {
  meta: { type: 'problem', schema: [] },
  create(context) {
    let editPage = false
    const found = []
    return {
      ImportDeclaration(node) {
        if (/\/(?:Recipe)?EditPage\.vue$/.test(node.source.value)) editPage = true
      },
      "CallExpression[callee.name='useHeldRecord']": (node) => found.push(node),
      'Program > VariableDeclaration > VariableDeclarator > Identifier.id[name=/^(?:opened|openedKey|startFields|filled)$/]': (node) => found.push(node),
      'Program:exit'() {
        if (!editPage) return
        for (const node of found) {
          context.report({
            node,
            message: 'An edit page takes its record, its form and the form as it opened from useEditPageForm, which holds the record while a write leaves and fills again when a sync changes it.',
          })
        }
      },
    }
  },
}

const reduceCall = 'CallExpression[callee.property.name=/^reduce(?:Right)?$/]'
const firstElement = 'MemberExpression.expression[computed=true][property.value=0]'

export const kunaPlugin = {
  rules: {
    'type-roles': typeRoles,
    'shoot-at': shootAt,
    'context-closes': refusedSyntax(
      ["CallExpression[callee.property.name='close'][callee.object.name=/(?:^c|C)ontext$|^browser$/]", "CallExpression[callee.property.name='close'][callee.object.property.name='browser']"],
      "Close a context through the session's closeContext from withBrowser in scripts/support/browsers.mjs, so a run whose Chrome dropped its connection records it and goes on with a new browser.",
    ),
    'open-screen': refusedSyntax(
      ["CallExpression[callee.property.name='goto']"],
      'Open an address with openScreen from scripts/support/openScreen.mjs, which opens it again when Chrome detaches the frame navigating there.',
    ),
    'date-parameters': dateParameters,
    'date-spans': dateSpans,
    'record-factories': recordFactories,
    'money-tone-colours': moneyToneColours,
    'picker-min-widths': pickerMinWidths,
    'scroll-boxes': scrollBoxes,
    'edit-page-fills': editPageFills,
    'edit-page-state': editPageState,
    'money-casts': refusedSyntax(
      [...castedAs('TSAsExpression'), ...castedAs('TSTypeAssertion')],
      'Make Money, AccountMoney, Percent, Share and Decimal with the functions in src/shared/money. A cast skips the check that keeps the brand true.',
    ),
    'book-casts': refusedSyntax(
      castToBook,
      'Build a book with a typed fixture, such as spendingBook or exampleStudio, or check it with satisfies. A cast hides a field the book no longer has or still lacks.',
    ),
    'money-scale': refusedSyntax(
      [
        `BinaryExpression[operator=/^[*\\/]$/][right.raw=${scaleLiteral}]`,
        `BinaryExpression[operator=/^[*\\/]$/][left.raw=${scaleLiteral}]`,
        `AssignmentExpression[operator=/^[*\\/]=$/][right.raw=${scaleLiteral}]`,
        `VariableDeclarator[init.raw=${scaleConstant}]:not([id.name=/DURATION|TIMEOUT|_MS$/])`,
      ],
      'Scale money and percentages with the functions in src/shared/money, such as moneyAt, shareOfPercent or amountOf, not by hand with 100 or 10,000.',
    ),
    'domain-rounding': refusedSyntax(
      ["CallExpression[callee.object.name='Math'][callee.property.name='round']"],
      'Domain code rounds through src/shared/money, half away from zero. Math.round rounds a tie up on both signs.',
    ),
    'domain-words': refusedSyntax(
      ['ImportDeclaration[source.value=/(?:^|\\/)words$/]'],
      'Domain code returns facts and presentation words them. Move the sentence to a words file beside the screen that shows it.',
    ),
    'window-queries': refusedSyntax(
      [
        "CallExpression[callee.name='useMediaQuery'] > Literal.arguments[value=/width/]",
        "CallExpression[callee.name='useMediaQuery'] > TemplateLiteral.arguments > TemplateElement[value.raw=/width/]",
      ],
      "A page follows the room the shell gives it, through roomAtLeast in src/shared/layout/pageRoom.ts, since the sidebar and the chat's dock narrow a page without narrowing the window.",
    ),
    'choice-buttons': refusedSyntax(
      ["VAttribute[directive=false][key.name='aria-pressed']", "VAttribute[directive=true][key.argument.name='aria-pressed']"],
      'A row of buttons that picks one of a few choices is a ChoiceButtons, which keeps them looking and behaving alike. A setting that is on or off is a USwitch.',
    ),
    'day-fields': refusedSyntax(
      ["VAttribute[directive=false][key.name='type'][value.value=/^(?:date|datetime-local)$/]"],
      "A day is typed in a DayField and a day with its time in a DayTimeField, which show them in the app's language. A native date field shows them in the browser's.",
    ),
    'day-field-labels': refusedSyntax(
      ["VElement[name='label'] VElement[rawName=/^Day(?:Time)?Field$/]"],
      'A DayField or a DayTimeField names itself with aria-label or a UFormField. A label around it sends a tap on the day to its calendar button.',
    ),
    'worded-refusals': refusedSyntax(
      ["ThrowStatement > NewExpression[callee.name='Error'] > Literal.arguments", "ThrowStatement > NewExpression[callee.name='Error'] > TemplateLiteral.arguments"],
      "A refused write reaches the person as the error's message, so it reads from the module's domain words in the person's language, never from a sentence written here.",
    ),
    'worded-step-refusals': refusedSyntax(
      [
        "NewExpression[callee.name='StepRefused'] > Literal.arguments",
        "NewExpression[callee.name='StepRefused'] > TemplateLiteral.arguments",
        "NewExpression[callee.name='StepRefused'] > ConditionalExpression.arguments > :matches(TemplateLiteral, Literal[value=/[A-Za-z]/])",
        "Property[key.name='refused'] > ArrayExpression > :matches(TemplateLiteral, Literal[value=/[A-Za-z]/])",
        "Property[key.name='refused'] > ArrayExpression > ConditionalExpression > :matches(TemplateLiteral, Literal[value=/[A-Za-z]/])",
        "CallExpression[callee.name='refused'] > :matches(TemplateLiteral, Literal[value=/[A-Za-z]/]).arguments",
        'Property[key.name=/^(heldBack|toCheck)$/] > Literal.value[value=/[A-Za-z]/]',
        'Property[key.name=/^(heldBack|toCheck)$/] > TemplateLiteral.value',
        'Property[key.name=/^(heldBack|toCheck)$/] > ArrowFunctionExpression > :matches(TemplateLiteral, Literal[value=/[A-Za-z]/]).body',
        ":matches(Property[key.name='heldBack'], VariableDeclarator[id.name='heldBack']) ArrayExpression > :matches(TemplateLiteral, Literal[value=/[A-Za-z]/])",
      ],
      "A refused step, and what a card holds back or asks to check, reach the chat as written, so they read from the assistant words of their app or pack in the chat's language, never from a sentence written here.",
    ),
    'card-settlement-accounts': refusedSyntax(
      [
        "NewExpression[callee.name='Set'] > MemberExpression.arguments[property.name='cardSettlementIbans']",
        "NewExpression[callee.name='Set'] > ChainExpression.arguments > MemberExpression[property.name='cardSettlementIbans']",
      ],
      'Read the card settlement accounts through cardSettlementAccounts in src/apps/company/settings/domain/cardSettlementAccounts.ts, so every lookup reads them from one place.',
    ),
    'counterparty-readings': refusedSyntax(
      ["ObjectExpression > Property[key.name='mergedByKey']"],
      'Make a counterparty reading through counterpartyReadingOf in src/apps/company/counterparties/domain/counterpartyIdentity.ts, so no lookup leaves out the merged counterparties.',
    ),
    'device-storage': refusedSyntax(
      ["Identifier[name='localStorage']"],
      'A choice kept on this device goes through src/shared/device/deviceChoice.ts, which gives the default where a private window denies the storage.',
    ),
    'tried-flags': refusedSyntax(
      [
        "VariableDeclarator > Identifier.id[name='tried']",
        ":function > Identifier.params[name='tried']",
        "VariableDeclarator:not([init.callee.name='useTried']) > ObjectPattern.id > Property > Identifier.value[name='tried']",
      ],
      "Whether Save was pressed comes from useTried in src/shared/ui/useTried.ts, which clears it as the dialog opens, so no dialog opens on its last opening's red fields.",
    ),
    'note-lines': noteLines,
    'tone-icons': toneIconPairs,
    'all-links': allLinks,
    'drill-link-cells': drillLinkCells,
    'move-buttons': refusedSyntax(
      [
        "VElement[rawName=/^(?:UButton|u-button)$/] > VStartTag > VAttribute[directive=false][key.name='icon'][value.value=/^i-lucide-arrow-(?:up|down)$/]",
        "VElement[rawName=/^(?:UButton|u-button)$/] > VStartTag > VAttribute[directive=true][key.argument.name='icon'] > VExpressionContainer Literal[value=/^i-lucide-arrow-(?:up|down)$/]",
      ],
      'A pair of buttons that moves a row up or down is a MoveButtons, which keeps both at 44 px and alike in every list.',
    ),
    'record-row-moves': refusedSyntax(
      ['VElement[rawName=/^(?:RecordRow|record-row)$/] VElement[rawName=/^(?:MoveButtons|move-buttons)$/]'],
      'A row that opens its page and moves up or down is a ListRow with page and its MoveButtons in #trailing, so its words end with the arrow before the buttons.',
    ),
    'page-header-actions': pageHeaderActions,
    'focus-outlines': {
      meta: { type: 'problem', schema: [] },
      create(context) {
        const visitors = {
          "VElement[name='style'] > VText"(node) {
            if (/(?:^|[;{\s])outline(?:-[a-z]+)?\s*:/.test(node.value)) {
              context.report({
                node,
                message: 'A control shows the one focus ring of :focus-visible in app.css, and a row that a card crops takes focus-inset. A style block never draws its own outline.',
              })
            }
          },
        }
        return context.sourceCode.parserServices.defineDocumentVisitor?.(visitors) ?? {}
      },
    },
    'sticky-band': {
      meta: { type: 'problem', schema: [] },
      create(context) {
        const visitors = {
          "VElement[name='style'] > VText"(node) {
            if (/(?:^|[;{\s])(?:top|inset|inset-block|inset-block-start)\s*:[^;}]*var\(\s*--sticky-band\b/.test(node.value)) {
              context.report({
                node,
                message:
                  'A heading that sticks under the bars at the top of the page takes group-row from app.css, which sets its line, its gap and its place under the selection bar. A style block never sticks to the sticky band.',
              })
            }
          },
        }
        return context.sourceCode.parserServices.defineDocumentVisitor?.(visitors) ?? {}
      },
    },
    'swatch-style': {
      meta: { type: 'problem', schema: [] },
      create(context) {
        const visitors = {
          "VElement[name='style'] > VText"(node) {
            if (/\.swatch\b/.test(node.value)) {
              context.report({
                node,
                message: 'A colour key beside a name is a swatch span with a swatch-* mark from app.css and its colour in --swatch. A style block never draws its own swatch.',
              })
            }
          },
        }
        return context.sourceCode.parserServices.defineDocumentVisitor?.(visitors) ?? {}
      },
    },
    'search-fields': refusedSyntax(
      [
        "VElement[rawName=/^(?:UInput|u-input)$/] > VStartTag > VAttribute[directive=false][key.name='icon'][value.value='i-lucide-search']",
        "VElement[rawName=/^(?:UInput|u-input)$/] > VStartTag > VAttribute[directive=true][key.argument.name='icon'] > VExpressionContainer Literal[value='i-lucide-search']",
      ],
      'A search over a list is a SearchField, which gives every search one look: its icon, its shorter placeholder on a phone, its size, its width and its cross.',
    ),
    'count-link-margins': refusedSyntax(
      [
        `${countLink} > VStartTag > VAttribute[directive=false][key.name='class'][value.value=${marginUtility}]`,
        `${countLink} > VStartTag > VAttribute[directive=true][key.argument.name='class'] Literal[value=${marginUtility}]`,
        `${countLink} > VStartTag > VAttribute[directive=true][key.argument.name='class'] TemplateElement[value.raw=${marginUtility}]`,
      ],
      "A CountLink under a row sits in the row's under slot, which starts it under the row's title past its lead, so it takes no margin of its own.",
    ),
    'handover-alerts': refusedSyntax(
      [
        "VElement[rawName=/^(?:UAlert|u-alert)$/] > VStartTag > VAttribute[directive=false][key.name='data-testid'][value.value=/-handover$/]",
        "VElement[rawName=/^(?:UAlert|u-alert)$/] > VStartTag > VAttribute[directive=true][key.argument.name='data-testid'] > VExpressionContainer Literal[value=/-handover$/]",
      ],
      'A warning of the rows a source handover takes out is a SourceHandoverAlert, so it looks and lists its rows alike in every app.',
    ),
    'link-rows': refusedSyntax(
      [
        `${linkIcon} > VStartTag > VAttribute[directive=false][key.name='name'][value.value='i-lucide-chevron-right']`,
        `${linkIcon} > VStartTag > VAttribute[directive=true][key.argument.name='name'] > VExpressionContainer > Literal[value='i-lucide-chevron-right']`,
        "VElement[name='li'] > VElement[rawName=/^(?:RouterLink|router-link)$/]",
      ],
      "A row of a list that opens a page is a ListRow with to, which draws its arrow on the title's line.",
    ),
    'empty-lines': emptyLines,
    'card-body-gaps': cardBodyGaps,
    'card-widths': cardWidths,
    'optional-selects': optionalSelects,
    'record-rows': recordRows,
    'virtual-table-widths': virtualTableWidths,
    'card-reasons': refusedSyntax(
      ["Property[key.name='reason'] > Literal.value[value=/[A-Za-z]/]", "Property[key.name='reason'] > TemplateLiteral.value > TemplateElement[value.raw=/[A-Za-z]/]"],
      "A card's reason is read by the person, so it comes from the app's words in both languages, never a sentence typed beside the operation.",
    ),
    'proposal-work': refusedSyntax(
      ['FunctionDeclaration[id.name=/Work$/] > BlockStatement > :not(ReturnStatement)'],
      "An app's proposal work only returns its work. Its plan hands the card what the card reads, so two checks at once never share a value kept beside them.",
    ),
    'seeded-reduce': refusedSyntax(
      [
        `${reduceCall}[arguments.length=1]`,
        `${reduceCall} > TSNonNullExpression.arguments:nth-child(2) > ${firstElement}`,
        `${reduceCall} > .arguments:nth-child(2) TSNonNullExpression > ${firstElement}`,
      ],
      'Give reduce a starting value that is there for an empty list. Without one, or with the first element as one, it throws on an empty list, so a function that picks from a list returns null for none and says so in its type.',
    ),
    'domain-classes': refusedSyntax(
      ['ClassDeclaration:not([superClass.name=/Error$/])', 'ClassExpression:not([superClass.name=/Error$/])'],
      'A domain model is an immutable record with pure functions beside it. check:figures reads object shapes, so a class can hide a figure from it. Only an Error subclass stays.',
    ),
  },
}
