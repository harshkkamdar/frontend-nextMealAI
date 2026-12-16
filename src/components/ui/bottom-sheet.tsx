'use client'

import { Drawer } from 'vaul'
import { type CSSProperties, type ReactNode, useRef } from 'react'
import { useSheetDepth } from '@/lib/depth'
import { SHEET_BOTTOM, useKeyboardInset } from '@/lib/use-keyboard-inset'

/** vaul's own release curve and duration (node_modules/vaul/style.css), so the screen behind moves with the sheet. */
const VAUL_EASE = { duration: 0.5, ease: [0.32, 0.72, 0, 1] as const }

export interface BottomSheetProps {
  open: boolean
  onClose: () => void
  /** Kept for API compatibility — sheets are content-sized; not used. */
  snapPoints?: (number | string)[]
  defaultSnapIndex?: number
  /** When false, drag/backdrop/Esc can't close it (use the X button). Default true. */
  dismissible?: boolean
  /** Extra classes on the sheet container. */
  className?: string
  ariaLabel?: string
  children: ReactNode
}

/**
 * The single bottom-sheet primitive for the whole app, built on `vaul`.
 *
 * FIQR v2 inset sheet (design-system.md): floats 8 pt in from the screen edges, with 28 pt corners and a solid
 * cream surface. It covers the tab bar (overlay z 60, sheet z 70; the bar is z 50), so
 * nothing peeks between the sheet and the nav.
 *
 * Depth: the screen behind steps back with the sheet (useSheetDepth; the route frame moves it), following the
 * finger while the sheet is dragged and vaul's curve when it settles.
 *
 * Sizing: CONTENT-SIZED (grows to fit, capped at 92% of the viewport, then the body scrolls). No snap
 * detents. Drag the handle down to dismiss.
 *
 * Layout contract: the sheet is a `flex flex-col`. Pass a header and a body; a scrollable body must be
 * `flex-1 min-h-0 overflow-y-auto`.
 */
export function BottomSheet({
  open,
  onClose,
  dismissible = true,
  className = '',
  ariaLabel,
  children,
}: BottomSheetProps) {
  const depth = useSheetDepth(open, VAUL_EASE)
  const sheetRef = useRef<HTMLDivElement>(null)
  // vaul's repositionInputs (off below) measured the sheet mid-slide and pinned that inline height on iOS, so a sheet
  // whose input autofocuses opened invisible and stayed half-height after the keyboard closed.
  useKeyboardInset(sheetRef, open)
  return (
    <Drawer.Root
      open={open}
      onOpenChange={(o) => { if (!o) onClose() }}
      onDrag={(_, dragged) => depth.drag(1 - Math.min(1, Math.max(0, dragged)))}
      onRelease={(_, stays) => { if (stays) depth.settle(true) }}
      dismissible={dismissible}
      repositionInputs={false}
      modal
    >
      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 z-[60] bg-ink/30 data-[state=open]:animate-[fiqr-fade-in_280ms_ease-out]" />
        {/* after:hidden drops vaul's ::after, which extends the glass 200% below the inset sheet as an undimmed strip. */}
        {/* --initial-transform: vaul's open and close keyframes travel this far, so the inset sheet and its shadow leave the
            screen entirely (at 100% its top 8 pt stayed in view, then vanished in one frame on unmount). */}
        <Drawer.Content
          ref={sheetRef}
          aria-label={ariaLabel}
          style={{
            '--initial-transform': 'calc(100% + var(--nav-clearance) + 32px)',
            // Sits on the keyboard when it is open; max-height beats a caller's fixed height, so tall sheets shrink to fit.
            bottom: SHEET_BOTTOM,
            maxHeight: 'min(calc(92vh - var(--nav-clearance) - var(--safe-top)), calc(var(--vvh, 100vh) - 16px))',
          } as CSSProperties}
          className={`bg-cream fixed inset-x-2 z-[70] after:hidden mx-auto flex max-w-[calc(28rem-16px)] flex-col rounded-[28px] shadow-[0_-8px_24px_rgba(17,28,53,.12)] outline-none ${className}`}
        >
          <Drawer.Handle className="!mx-auto !mt-2.5 !mb-1 !h-[5px] !w-9 shrink-0 !bg-ink-16" />
          {/* Radix/vaul require an accessible title; visually hidden. */}
          <Drawer.Title className="sr-only">{ariaLabel ?? 'Sheet'}</Drawer.Title>
          {children}
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  )
}
