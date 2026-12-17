import { useEffect, useState } from 'react'

/**
 * True while a text field has focus on a touch screen, i.e. while the on-screen keyboard is up. iOS 27 Safari floats its
 * ^ ˅ ✓ toolbar over the page's bottom edge, outside anything visualViewport reports (measured: Weight's Save sat
 * exactly on the visible bottom and still under it), so bottom bars step aside while typing instead.
 */
export function useTyping(): boolean {
  const [typing, setTyping] = useState(false)
  useEffect(() => {
    if (!window.matchMedia?.('(pointer: coarse)').matches) return
    // On focusout the next field isn't focused yet; read a tick later so moving between fields doesn't flicker.
    const update = () => setTimeout(() => setTyping(!!document.activeElement?.matches('input, textarea, [contenteditable]')))
    document.addEventListener('focusin', update)
    document.addEventListener('focusout', update)
    return () => {
      document.removeEventListener('focusin', update)
      document.removeEventListener('focusout', update)
    }
  }, [])
  return typing
}
