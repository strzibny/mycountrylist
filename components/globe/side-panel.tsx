"use client"

import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react'

/** Below this width the side panel becomes a bottom sheet (Tailwind's `md`). */
export const DESKTOP_QUERY = '(min-width: 768px)'

export const isDesktop = () => typeof window !== 'undefined' && window.matchMedia(DESKTOP_QUERY).matches

/**
 * Which panel to show after a pick on the globe. On desktop the panel opens to `target`.
 * On phones the panel is a bottom sheet over the globe, so a closed one stays closed
 * (the bottom bar shows the count) and an open one switches to `target`.
 */
export function panelAfterPick<V extends string>(current: V | 'none', target: V, desktop: boolean): V | 'none' {
  return current === 'none' && !desktop ? 'none' : target
}

/** Pulled further than this (px), or flicked faster than this (px/ms), the sheet closes. */
const CLOSE_DISTANCE = 100
const CLOSE_VELOCITY = 0.5
const CLOSE_MS = 200

/**
 * Panel over the globe: a fixed-width column on the right on desktop, a bottom sheet
 * covering the lower part of the screen on phones (the globe stays visible above it).
 * The sheet's handle drags it down to close; a tap on the handle closes it too.
 */
export function SidePanel({ children, onClose }: { children: ReactNode; onClose?: () => void }) {
  const sheetRef = useRef<HTMLDivElement>(null)
  const drag = useRef<{ startY: number; lastY: number; lastT: number; velocity: number } | null>(null)
  const [offset, setOffset] = useState(0)
  const [dragging, setDragging] = useState(false)

  const close = () => {
    setOffset(sheetRef.current?.offsetHeight ?? window.innerHeight)
    setTimeout(() => onClose?.(), CLOSE_MS)
  }
  const closeRef = useRef(close)
  useEffect(() => { closeRef.current = close })

  // Phones: touching the globe above the sheet means the user wants the globe, so the
  // sheet slides away and the touch carries on there (a tap picks, a drag rotates)
  useEffect(() => {
    const onPointerDown = (e: globalThis.PointerEvent) => {
      if (!isDesktop() && e.target instanceof HTMLCanvasElement) closeRef.current()
    }
    document.addEventListener('pointerdown', onPointerDown, true)
    return () => document.removeEventListener('pointerdown', onPointerDown, true)
  }, [])

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { startY: e.clientY, lastY: e.clientY, lastT: e.timeStamp, velocity: 0 }
    setDragging(true)
  }

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (!d) return
    const dt = e.timeStamp - d.lastT
    if (dt > 0) d.velocity = (e.clientY - d.lastY) / dt
    d.lastY = e.clientY
    d.lastT = e.timeStamp
    setOffset(Math.max(0, e.clientY - d.startY)) // only downwards
  }

  const onPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (!d) return
    drag.current = null
    setDragging(false)
    const moved = e.clientY - d.startY
    if (Math.abs(moved) < 5 || moved > CLOSE_DISTANCE || d.velocity > CLOSE_VELOCITY) close()
    else setOffset(0)
  }

  const onPointerCancel = () => {
    drag.current = null
    setDragging(false)
    setOffset(0)
  }

  return (
    <div
      ref={sheetRef}
      className="absolute inset-x-0 bottom-0 z-10 h-[70%] rounded-t-2xl overflow-hidden bg-card border-t md:border-t-0 md:border-l border-border shadow-xl flex flex-col md:inset-x-auto md:right-0 md:top-16 md:bottom-0 md:w-80 md:h-auto md:rounded-none"
      style={{
        transform: offset ? `translateY(${offset}px)` : undefined,
        transition: dragging ? 'none' : `transform ${CLOSE_MS}ms ease-out`,
      }}
    >
      <div
        role="button"
        aria-label="Close panel"
        tabIndex={0}
        className="md:hidden flex justify-center pt-3 pb-2 shrink-0 cursor-grab active:cursor-grabbing touch-none select-none"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); close() } }}
      >
        <span className="h-1.5 w-12 rounded-full bg-muted-foreground/40" />
      </div>
      {children}
    </div>
  )
}
