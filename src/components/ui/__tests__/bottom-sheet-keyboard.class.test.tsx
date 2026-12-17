import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { act, render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { BottomSheet } from '../bottom-sheet'
import { ResizableSheet } from '../resizable-sheet'

// Class: on iPhone, vaul's repositionInputs measured the sheet while it slid in and pinned that height inline,
// so sheets whose input autofocuses opened invisible and stayed half-height after the keyboard closed.
it('keeps vaul behind BottomSheet with its input repositioning off', () => {
  const vaulUsers = readdirSync('src', { recursive: true, encoding: 'utf8' })
    .filter((file) => /\.tsx?$/.test(file) && !file.includes('__tests__'))
    .filter((file) => /from ['"]vaul['"]/.test(readFileSync(join('src', file), 'utf8')))
  expect(vaulUsers).toEqual(['components/ui/bottom-sheet.tsx'])
  expect(readFileSync('src/components/ui/bottom-sheet.tsx', 'utf8')).toContain('repositionInputs={false}')
})

it.each([
  ['BottomSheet', BottomSheet],
  ['ResizableSheet', ResizableSheet],
])('%s sits on the keyboard from the visible viewport, and back down when it closes', (_, Sheet) => {
  const viewport = Object.assign(new EventTarget(), { height: 874, offsetTop: 0 })
  Object.defineProperty(window, 'visualViewport', { value: viewport, configurable: true })
  Object.defineProperty(window, 'innerHeight', { value: 874, configurable: true })
  Object.defineProperty(document.documentElement, 'clientHeight', { value: 874, configurable: true })
  render(<Sheet open onClose={() => {}} ariaLabel="Add to day 1"><input autoFocus /></Sheet>)
  const sheet = screen.getByRole('dialog')
  expect(sheet.style.bottom).toContain('var(--kb')

  act(() => { viewport.height = 500; viewport.dispatchEvent(new Event('resize')) })
  expect(sheet.style.getPropertyValue('--kb')).toBe('374px')
  expect(sheet.style.getPropertyValue('--vvh')).toBe('500px')

  // iOS can also pan the visible area up instead of only shrinking it, and Safari then shrinks innerHeight by the same
  // amount (measured: clientHeight 714, innerHeight 561, offsetTop 153), so innerHeight can't be the page height.
  act(() => {
    viewport.offsetTop = 60
    Object.defineProperty(window, 'innerHeight', { value: 814, configurable: true })
    viewport.dispatchEvent(new Event('scroll'))
  })
  expect(sheet.style.getPropertyValue('--kb')).toBe('314px')

  act(() => { viewport.height = 874; viewport.offsetTop = 0; viewport.dispatchEvent(new Event('resize')) })
  expect(sheet.style.getPropertyValue('--kb')).toBe('0px')
  expect(sheet.style.getPropertyValue('--vvh')).toBe('874px')
})

// Class: a bar fixed to the screen's bottom edge (Save on Weight) sits under the iPhone keyboard. Bars ride on it via
// KEYBOARD_BOTTOM; the ones below stay docked on purpose.
const DOCKED = {
  'components/layout/tab-bar.tsx': 'hidden while typing',
  'app/(app)/train/session/page.tsx': 'docked so it never floats over the sets',
  'app/(app)/chat/session/page.tsx': 'the composer is the focused field, which Safari keeps in view',
  'components/admin/UserDetailSheet.tsx': 'a full-height side panel, not a bar',
}
it('rides every bottom-fixed bar on the keyboard', () => {
  const bars = readdirSync('src', { recursive: true, encoding: 'utf8' })
    .filter((file) => /\.tsx$/.test(file) && !file.includes('__tests__') && !(file in DOCKED))
    .filter((file) => /fixed[^"'`]*\bbottom-0\b|\bbottom-0\b[^"'`]*fixed/.test(readFileSync(join('src', file), 'utf8')))
  expect(bars).toEqual([])
  for (const file of ['components/logs/manual-log-shell.tsx', 'components/logs/photo-result.tsx', 'components/onboarding/onboarding-step.tsx']) {
    expect(readFileSync(join('src', file), 'utf8')).toContain('bottom: KEYBOARD_BOTTOM')
  }
})
