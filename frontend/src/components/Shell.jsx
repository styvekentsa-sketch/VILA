import { Building2, CalendarCheck, CircleUserRound, Compass, KeyRound, LogIn, Play, ShieldCheck } from 'lucide-react'
import { useLayoutEffect, useRef } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../context/auth.js'
import { useUnread } from '../lib/unread.js'

const item = (to, label, icon) => ({ to, label, icon })

function navItems(user) {
  const items = [item('/', 'Feed', Play), item('/explore', 'Explore', Compass)]
  if (!user) return [...items, item('/login', 'Log in', LogIn)]
  if (user.role === 'tenant') items.push(item('/bookings', 'Bookings', CalendarCheck))
  else items.push(item('/landlord', 'My listings', Building2))
  if (user.role === 'admin') items.push(item('/admin', 'Admin', ShieldCheck))
  else items.push(item('/tenancy', 'Tenancy', KeyRound))
  return [...items, item('/account', 'Account', CircleUserRound)]
}

/** Bottom bar on phones, icon rail on tablets, labelled sidebar on desktop. */
export default function Shell() {
  const { user } = useAuth()
  const { pathname, hash } = useLocation()
  const onFeed = pathname === '/'
  const main = useRef(null)
  // Unread messages of every lease, checked every few seconds; admins have no tenancy.
  const unread = useUnread(undefined, { enabled: Boolean(user) && user.role !== 'admin' })

  // A new page starts at its top, unless the address points to a section.
  useLayoutEffect(() => {
    if (!hash) main.current?.scrollTo(0, 0)
  }, [pathname, hash])

  return (
    <div className="flex h-dvh flex-col md:flex-row">
      <nav
        aria-label="Main"
        className={`order-last flex shrink-0 border-t pb-[env(safe-area-inset-bottom)] md:order-first md:w-20 md:flex-col md:gap-1 md:border-t-0 md:border-r md:p-3 lg:w-60 ${onFeed ? 'border-white/10 bg-night text-white' : 'border-line bg-card'}`}
      >
        <Link to="/" className="mb-4 hidden md:block">
          <img src="/vila-logo.png" alt="VILA home" className="size-12 rounded-xl bg-white p-1" />
        </Link>
        {navItems(user).map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) =>
              `flex min-h-14 flex-1 flex-col transition-[opacity,background-color] duration-100 items-center justify-center gap-0.5 text-[11px] font-medium md:min-h-12 md:flex-none md:rounded-xl lg:flex-row lg:justify-start lg:gap-3 lg:px-3 lg:text-base ${
                isActive ? 'font-semibold md:bg-coral/15 [&_svg]:text-coral' : 'opacity-75 hover:opacity-100 active:opacity-100'
              }`
            }
          >
            <span className="relative">
              <Icon className="size-6 lg:size-5" />
              {to === '/tenancy' && unread > 0 && (
                <span key={unread} className={`pop absolute -top-1.5 -right-2.5 min-w-5 rounded-full bg-coral px-1 text-center text-[11px] leading-5 font-bold text-white ring-2 ${onFeed ? 'ring-night' : 'ring-card'}`}>{unread > 9 ? '9+' : unread}</span>
              )}
            </span>
            {label}
            {to === '/tenancy' && unread > 0 && <span className="sr-only">, {unread} unread {unread > 1 ? 'messages' : 'message'}</span>}
          </NavLink>
        ))}
      </nav>
      <main ref={main} className={`min-h-0 flex-1 ${onFeed ? 'bg-night' : 'overflow-y-auto overscroll-y-contain'}`}>
        <Outlet />
      </main>
    </div>
  )
}
