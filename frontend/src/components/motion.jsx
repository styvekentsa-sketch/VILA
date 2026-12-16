import { useEffect, useRef } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { expandTo, useEdgeResistance } from '../lib/motion.js'
import { Button } from './ui.jsx'

/** Animated check: the circle and the tick are drawn, then a ring pulses once. */
export function SuccessMark({ className = 'size-7', animate = true }) {
  return (
    <span className={`inline-grid shrink-0 place-items-center ${animate ? 'success-mark' : ''} ${className}`} aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="size-full">
        <circle cx="12" cy="12" r="10" />
        <path d="m7.5 12.5 3 3 6-6.5" />
      </svg>
    </span>
  )
}

/**
 * Two states of one control. Both icons stay in place and cross-fade with
 * a little scale and blur, so the change never looks like a glitch.
 */
export function SwapIcon({ on, onIcon: On, offIcon: Off, className = 'size-5', onClassName = '' }) {
  return (
    <span className="icon-swap" aria-hidden="true">
      <Off data-on={String(!on)} className={className} />
      <On data-on={String(on)} className={`${className} ${onClassName}`} />
    </span>
  )
}

/** A block that opens from its top edge instead of appearing at once. */
export function Collapse({ open, children, id }) {
  return (
    <div id={id} className="expander" data-open={String(Boolean(open))} inert={!open}>
      <div>{children}</div>
    </div>
  )
}

/**
 * Focus sheet: a bottom sheet on phones and a centred dialog on larger
 * screens. The rest of the page is dimmed, so one task stands out.
 * "onClose" runs on Escape, and on a tap on the dimmed background unless
 * the sheet is not "dismissible" (a task that must be answered).
 */
export function Sheet({ label, onClose, dismissible = true, children }) {
  const ref = useRef(null)
  useEffect(() => {
    const dialog = ref.current
    if (!dialog.open) dialog.showModal()
    // showModal() focuses the first button; a sheet can name a safer one.
    dialog.querySelector('[data-autofocus]')?.focus()
    return () => dialog.open && dialog.close()
  }, [])

  return (
    <dialog ref={ref} aria-label={label} className="sheet"
      onCancel={(e) => { e.preventDefault(); onClose?.() }}
      onClick={(e) => dismissible && e.target === ref.current && onClose?.()}>
      <div className="p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        <span className="mx-auto mb-4 block h-1.5 w-10 rounded-full bg-line sm:hidden" aria-hidden="true" />
        {children}
      </div>
    </dialog>
  )
}

/** Asks before an action that cannot be undone. The safe choice has the focus. */
export function ConfirmDialog({ title, text, confirm, cancel = 'Keep it', danger, busy, onConfirm, onClose }) {
  return (
    <Sheet label={title} onClose={busy ? undefined : onClose}>
      <h2 className="text-lg font-semibold">{title}</h2>
      {text && <p className="mt-1 text-muted">{text}</p>}
      <div className="mt-5 grid gap-2 sm:grid-cols-2">
        <Button className="btn-lg sm:order-last" variant={danger ? 'danger' : 'primary'} busy={busy} onClick={onConfirm}>{confirm}</Button>
        <Button className="btn-lg" variant="outline" disabled={busy} onClick={onClose} data-autofocus>{cancel}</Button>
      </div>
    </Sheet>
  )
}

/**
 * Link whose picture grows into the next page. The picture is the element
 * marked data-expand inside the link, or inside its closest data-expand-scope.
 */
export function ExpandLink({ to, state, onClick, ...props }) {
  const navigate = useNavigate()
  const open = (event) => {
    onClick?.(event)
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    const scope = event.currentTarget.closest('[data-expand-scope]') ?? event.currentTarget
    expandTo(navigate, to, scope.querySelector('[data-expand]'), state)
  }
  return <Link to={to} state={state} onClick={open} {...props} />
}

/** Horizontal row of chips or thumbnails, with resistance at both ends. */
export function ScrollRow({ className = '', children, ...props }) {
  const ref = useRef(null)
  useEdgeResistance(ref, 'x')
  return <div ref={ref} className={`flex gap-2 overflow-x-auto [scrollbar-width:none] ${className}`} {...props}>{children}</div>
}
