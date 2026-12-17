import { type RefObject, useEffect } from 'react'

/**
 * iOS keyboard: the layout viewport keeps its height, so a bottom-fixed sheet or bar ends up under the keyboard. While
 * `active`, writes the keyboard height (--kb) and the visible height (--vvh) onto `ref` from the visual viewport,
 * for its bottom and max-height to read. Never measures the sheet, so a sheet still sliding in can't skew it.
 */
export function useKeyboardInset(ref: RefObject<HTMLElement | null>, active: boolean) {
  useEffect(() => {
    const vv = window.visualViewport
    if (!active || !vv) return
    const update = () => {
      // Not innerHeight: with the keyboard open, iOS Safari shrinks it by however far the page has scrolled, so a
      // scrolled page (Weight with Notes focused) measured a 24 px keyboard instead of 177 px (iOS 27 simulator).
      const page = document.documentElement.clientHeight
      ref.current?.style.setProperty('--kb', `${Math.max(0, page - vv.height - vv.offsetTop)}px`)
      ref.current?.style.setProperty('--vvh', `${vv.height}px`)
    }
    const frame = requestAnimationFrame(update)
    vv.addEventListener('resize', update)
    vv.addEventListener('scroll', update)
    return () => {
      cancelAnimationFrame(frame)
      vv.removeEventListener('resize', update)
      vv.removeEventListener('scroll', update)
    }
  }, [ref, active])
}

/** A fixed bar's `bottom`: on the keyboard's top edge while it is open, the screen's bottom edge otherwise. */
export const KEYBOARD_BOTTOM = 'var(--kb, 0px)'
/** Sits a sheet 8 pt above the keyboard when it is open, else on the nav clearance. */
export const SHEET_BOTTOM = 'max(var(--nav-clearance), calc(var(--kb, 0px) + 8px))'
