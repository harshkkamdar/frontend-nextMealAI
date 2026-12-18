import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { act, render, renderHook, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { BottomSheet } from '../bottom-sheet'
import { ResizableSheet } from '../resizable-sheet'
import { useTyping } from '@/lib/use-typing'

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

// Class: a bar fixed to the screen's bottom edge (Save on Weight) sits under the iPhone keyboard's floating ✓ toolbar,
// which visualViewport doesn't report. Bars step aside while typing (useTyping); the ones below stay docked on purpose.
const DOCKED = {
  'components/layout/tab-bar.tsx': 'goes behind the keyboard with the page',
  'app/(app)/train/session/page.tsx': 'docked so it never floats over the sets',
  'app/(app)/chat/session/page.tsx': 'the composer is the focused field, which Safari keeps in view',
  'components/admin/UserDetailSheet.tsx': 'a full-height side panel, not a bar',
}
it('steps every bottom-fixed bar aside while the keyboard is up', () => {
  const bars = readdirSync('src', { recursive: true, encoding: 'utf8' })
    .filter((file) => /\.tsx$/.test(file) && !file.includes('__tests__') && !(file in DOCKED))
    .filter((file) => {
      const source = readFileSync(join('src', file), 'utf8')
      return /fixed[^"'`]*\bbottom-0\b|\bbottom-0\b[^"'`]*fixed/.test(source) && !source.includes('useTyping()')
    })
  expect(bars).toEqual([])
})

// 100vh is Safari's tallest view, 40 px taller than what shows, so a page sized to it stays scrolled under the
// header after the keyboard closes. Page frames use svh (the visible height) or dvh.
it('sizes pages to the visible height, never 100vh', () => {
  const tall = readdirSync('src', { recursive: true, encoding: 'utf8' })
    .filter((file) => /\.tsx$/.test(file) && !file.includes('__tests__') && !file.includes('(lab)'))
    .filter((file) => /\b(min-)?h-screen\b/.test(readFileSync(join('src', file), 'utf8')))
  expect(tall).toEqual([])
})

it('reports typing only while a text field has focus on a touch screen', async () => {
  const coarse = (matches: boolean) => Object.defineProperty(window, 'matchMedia', { configurable: true, value: () => ({ matches }) })
  const settle = () => act(() => new Promise((resolve) => setTimeout(resolve, 0)))
  const field = document.body.appendChild(document.createElement('textarea'))
  const button = document.body.appendChild(document.createElement('button'))

  coarse(true)
  const touch = renderHook(() => useTyping())
  field.focus(); await settle()
  expect(touch.result.current).toBe(true)
  button.focus(); await settle()
  expect(touch.result.current).toBe(false)

  // With a mouse, Save stays put: hiding it on focus would pull it from under a click that blurs the field.
  coarse(false)
  const mouse = renderHook(() => useTyping())
  field.focus(); await settle()
  expect(mouse.result.current).toBe(false)
  field.remove(); button.remove()
})
