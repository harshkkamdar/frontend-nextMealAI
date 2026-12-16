import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import ts from 'typescript'
import { expect, it } from 'vitest'

const contentSizedAllowList = [
  'components/chat/session-list.tsx', // Rename focuses a single title field with no search results.
  'components/logs/food-form-sheet.tsx', // Add food focuses Name in a fixed set of fields.
]

function containsSearch(node: ts.Node): boolean {
  if (ts.isJsxElement(node) && node.openingElement.tagName.getText() === 'BottomSheet') return false
  if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
    const tag = node.tagName.getText()
    if (tag === 'SearchSheet' || tag === 'SearchablePicker') return true
    if (tag !== 'button' && node.attributes.properties.some((prop) =>
      ts.isJsxAttribute(prop) && prop.name.getText() === 'autoFocus'
    )) return true
  }
  // Field helpers may pass autoFocus to the input through a props object.
  if (ts.isPropertyAssignment(node) && node.name.getText() === 'autoFocus') return true
  return ts.forEachChild(node, containsSearch) ?? false
}

it('gives each search sheet a fixed height before the iPhone keyboard opens', () => {
  const contentSized: string[] = []
  const fixed: string[] = []
  for (const file of readdirSync('src', { recursive: true, encoding: 'utf8' })) {
    if (!file.endsWith('.tsx') || file.includes('__tests__')) continue
    const source = readFileSync(join('src', file), 'utf8')
    if (!source.includes('<BottomSheet')) continue
    const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)

    // Check each opening tag separately so another sheet or a child's height cannot satisfy the guard.
    function visit(node: ts.Node) {
      if (ts.isJsxElement(node) && node.openingElement.tagName.getText() === 'BottomSheet' && node.children.some(containsSearch)) {
        const classes = node.openingElement.attributes.properties.find((prop) =>
          ts.isJsxAttribute(prop) && prop.name.getText() === 'className'
        )
        if (/(?:^|[^\w-])h-\[/.test(classes?.getText() ?? '')) fixed.push(file)
        else contentSized.push(file)
      }
      ts.forEachChild(node, visit)
    }
    visit(tree)
  }

  expect(fixed).toEqual(expect.arrayContaining([
    'components/plans/search-sheet.tsx',
    'components/diary/food-search-sheet.tsx',
    'app/(app)/train/session/page.tsx',
  ]))
  expect(contentSized.sort()).toEqual(contentSizedAllowList)
})

it.each([
  ['chat/report-sheet.tsx', 'shrink-0 overflow-hidden'],
  ['dashboard/quick-log-sheet.tsx', 'shrink-0"><WeightTrend'],
  ['logs/food-item-sheet.tsx', 'shrink-0 grid-cols-4'],
])('keeps %s fixed and its expanding content scrollable above the keyboard', (file, group) => {
  const source = readFileSync(join('src/components', file), 'utf8')
  const sheet = source.match(/<BottomSheet\b[^>]*>/g)?.find((tag) => !tag.includes('open={false}'))
  expect(sheet).toContain('h-[calc(92vh-var(--nav-clearance)-var(--safe-top))]')
  expect(source).toContain('min-h-0 flex-1 overflow-y-auto')
  expect(source).toContain(group)
})

it('keeps builder results from shrinking inside the scrollable sheet', () => {
  const source = readFileSync('src/components/plans/search-sheet.tsx', 'utf8')
  expect(source).toMatch(/<div\b(?=[^>]*aria-live="polite")[^>]*className="[^"]*\bshrink-0\b/)
})
