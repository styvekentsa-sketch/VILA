import { LogIn } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'

/**
 * The compact "Log in" of the top bar, for visitors on phones, who have no
 * bottom bar. Computers keep it in the sidebar, so it is hidden there.
 * `overlay` is the version drawn over the video of the feed.
 */
export default function GuestLogin({ overlay = false, className = '' }) {
  const { pathname } = useLocation()
  return (
    <Link to="/login" state={pathname === '/feed' ? undefined : { from: pathname }}
      className={`inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-sm font-semibold whitespace-nowrap max-[399px]:px-3 transition-[background-color,transform] duration-100 active:scale-95 md:hidden ${
        overlay ? 'bg-black/45 text-white hover:bg-black/60' : 'border border-line bg-card text-ink hover:bg-coral/10'
      } ${className}`}>
      <LogIn className="size-4 max-[399px]:hidden" aria-hidden="true" /> Log in
    </Link>
  )
}
