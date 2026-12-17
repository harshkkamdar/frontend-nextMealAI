import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'

// Class: a count followed by a fixed plural noun reads "1 servings", "1 glasses", "1 weeks". Counts go through
// plural() or a `=== 1` choice; "3 of 5 sets" and "2/4 exercises" read fine either way.
const NOUNS = 'servings|glasses|weeks|days|hours|sets|reps|items|meals|exercises|workouts|sessions|photos|changes'
// A JSX prop (`weeks={weeks}`) is not a label.
const COUNT_THEN_NOUN = new RegExp(`(?<!(?:of |/)\\$?)(?:\\$\\{|(?<!\\$)\\{)([^{}]+)\\}\\s?(${NOUNS})\\b(?!=)`, 'g')

it('says "1 serving", never "1 servings"', () => {
  const offenders: string[] = []
  for (const file of readdirSync('src', { recursive: true, encoding: 'utf8' })) {
    if (!/\.tsx?$/.test(file) || file.includes('__tests__') || file.includes('(lab)')) continue
    readFileSync(join('src', file), 'utf8').split('\n').forEach((line, i) => {
      if (/plural\(|[!=]== '?1'?/.test(line)) return
      for (const match of line.matchAll(COUNT_THEN_NOUN)) {
        // Names (`${name} sets`), constants (8 glasses) and decimals (7.0 hours) are not a bare count.
        if (!/name$|^[A-Z_]+$|toFixed\(/.test(match[1].trim())) offenders.push(`${file}:${i + 1} ${match[0]}`)
      }
    })
  }
  expect(offenders).toEqual([])
})
