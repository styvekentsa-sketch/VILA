import { useEffect } from 'react'

export const prefersReducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

let running = null
/** Resolves when the current page expansion is over (at once if there is none). */
export const expansionDone = () => running?.finished.catch(() => {}) ?? Promise.resolve()

/**
 * Opens a page so that "source" (a picture) grows into the element of the
 * new page marked data-expand-target, with the View Transitions API.
 * Browsers without it, or users who ask for less motion, simply change page.
 */
export function expandTo(navigate, to, source, state) {
  const go = () => navigate(to, { state })
  if (!source || !document.startViewTransition || prefersReducedMotion()) return go()
  source.style.viewTransitionName = 'expand'
  running = document.startViewTransition(() => {
    source.style.viewTransitionName = '' // only the new page may carry the name now
    go()
    // The router renders the new page in a React transition: wait for it, at most 300 ms.
    // (Animation frames are paused during this step, hence setTimeout.)
    return new Promise((resolve) => {
      const start = performance.now()
      const ready = () => window.location.pathname === to && document.querySelector('[data-expand-target]')
      const tick = () => (ready() || performance.now() - start > 300 ? resolve() : setTimeout(tick, 16))
      tick()
    })
  })
  running.finished.finally(() => { running = null })
}

/**
 * Rubber band at the ends of a scroll box: pulling past the first or last
 * item moves the content a little, with growing resistance, and it springs
 * back on release. The native effect of the browser is replaced by this one.
 * "active" restarts it when the scroll box appears (a list loaded later).
 */
export function useEdgeResistance(ref, axis = 'y', active = true) {
  useEffect(() => {
    const box = ref.current
    if (!active || !box || prefersReducedMotion()) return
    const vertical = axis === 'y'
    const atStart = () => (vertical ? box.scrollTop : box.scrollLeft) <= 0
    const atEnd = () => (vertical ? box.scrollTop + box.clientHeight : box.scrollLeft + box.clientWidth) >= (vertical ? box.scrollHeight : box.scrollWidth) - 1
    let pull = 0
    let last = null
    let timer

    const show = (animated) => {
      const shift = Math.sign(pull) * Math.min(80, Math.abs(pull) * 0.35)
      box.style.transition = animated ? 'transform 520ms var(--ease-spring)' : 'none'
      box.style.transform = shift ? `translate${vertical ? 'Y' : 'X'}(${shift}px)` : ''
    }
    const push = (step) => {
      const outward = (step > 0 && atStart()) || (step < 0 && atEnd())
      if (!pull && !outward) return
      const next = pull + step
      pull = Math.sign(next) === Math.sign(pull) || !pull ? next : 0 // back inside: stop resisting
      show(false)
    }
    const release = () => {
      if (!pull) return
      pull = 0
      show(true)
    }

    const point = (event) => (vertical ? event.touches[0].clientY : event.touches[0].clientX)
    const onStart = (event) => { last = point(event) }
    const onMove = (event) => {
      if (last === null) return
      const now = point(event)
      push(now - last)
      last = now
    }
    const onEnd = () => { last = null; release() }
    const onWheel = (event) => {
      const delta = vertical ? event.deltaY : event.deltaX // a vertical wheel over a row scrolls the page
      push(-delta * 0.6)
      clearTimeout(timer)
      timer = setTimeout(release, 140)
    }

    box.style.overscrollBehavior = 'none'
    box.addEventListener('touchstart', onStart, { passive: true })
    box.addEventListener('touchmove', onMove, { passive: true })
    box.addEventListener('touchend', onEnd)
    box.addEventListener('touchcancel', onEnd)
    box.addEventListener('wheel', onWheel, { passive: true })
    return () => {
      clearTimeout(timer)
      box.removeEventListener('touchstart', onStart)
      box.removeEventListener('touchmove', onMove)
      box.removeEventListener('touchend', onEnd)
      box.removeEventListener('touchcancel', onEnd)
      box.removeEventListener('wheel', onWheel)
    }
  }, [ref, axis, active])
}
