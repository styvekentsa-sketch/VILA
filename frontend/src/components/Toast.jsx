import { CircleAlert } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ToastContext } from '../lib/toast.js'
import { SuccessMark } from './motion.jsx'

/** Holds the single toast on screen. Pages call useToast() from lib/toast.js. */
export default function ToastProvider({ children }) {
  const [toast, setToast] = useState(null)
  const timer = useRef(null)

  const show = useCallback((text, options = {}) => {
    clearTimeout(timer.current)
    setToast({ text, ...options, key: Date.now() }) // a new key replays the entrance
    timer.current = setTimeout(() => setToast(null), options.error ? 5000 : 2600)
  }, [])
  useEffect(() => () => clearTimeout(timer.current), [])

  return (
    <ToastContext.Provider value={show}>
      {children}
      {/* Top of the screen on phones, away from the main actions under the thumb; bottom right on larger screens. */}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 top-[calc(0.75rem+env(safe-area-inset-top))] z-50 flex justify-center px-4 md:inset-x-auto md:top-auto md:right-6 md:bottom-6">
        {toast && (
          <div className="overflow-hidden rounded-2xl">
            <p key={toast.key} className={`toast pointer-events-auto flex min-h-13 items-center gap-3 rounded-2xl px-4 py-2 font-medium shadow-lg ${toast.error ? 'bg-danger text-white' : 'bg-navy text-white dark:bg-white dark:text-navy'}`}>
              {toast.error ? <CircleAlert className="size-6 shrink-0" /> : <SuccessMark className="size-6 text-[#5fd39c] dark:text-[#12734a]" />}
              <span>{toast.text}</span>
              {toast.link && <Link to={toast.link.to} onClick={() => setToast(null)} className="ml-1 grid min-h-11 place-content-center px-2 font-semibold text-sunset underline">{toast.link.label}</Link>}
            </p>
          </div>
        )}
      </div>
    </ToastContext.Provider>
  )
}
