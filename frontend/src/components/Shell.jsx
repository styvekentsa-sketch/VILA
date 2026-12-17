import { Bell, Building2, CalendarCheck, CircleUserRound, KeyRound, LogIn, Play, ShieldCheck, UserPlus } from 'lucide-react'
import { useLayoutEffect, useRef } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../context/auth.js'
import { useActivityCount, useUnread } from '../lib/unread.js'
import Avatar from './Avatar.jsx'
import { ThemeButton } from './ThemeSwitch.jsx'

// `short` is the label of the bottom bar of phones, where five items share the width.
// Explore has no item: it is the first tab of the Explore / For you switcher of the feed.
const item = (to, label, icon, short = label) => ({ to, label, icon, short })

function navItems(user) {
  const items = [item('/', 'Feed', Play)]
  if (!user) return [...items, item('/login', 'Log in', LogIn), item('/register', 'Sign up', UserPlus)]
  if (user.role === 'tenant') items.push(item('/bookings', 'Bookings', CalendarCheck))
  else items.push(item('/landlord', 'My listings', Building2, 'Listings'))
  if (user.role === 'admin') items.push(item('/admin', 'Admin', ShieldCheck))
  else items.push(item('/tenancy', 'Tenancy', KeyRound))
  return [...items, item('/activity', 'Activity', Bell), item('/account', 'Account', CircleUserRound)]
}

/** Bottom bar on phones, icon rail on tablets, labelled sidebar on desktop. */
export default function Shell() {
  const { user } = useAuth()
  const { pathname, hash } = useLocation()
  const onFeed = pathname === '/'
  // Feed stays lit on both tabs of the discovery view: For you (/) and Explore.
  const onDiscover = onFeed || pathname === '/explore'
  const main = useRef(null)
  // Unread messages of every lease, checked every few seconds; admins have no tenancy.
  const unread = useUnread(undefined, { enabled: Boolean(user) && user.role !== 'admin' })
  // New comments, likes, requests, payments... since the Activity page was last opened.
  const activity = useActivityCount({ enabled: Boolean(user) })
  const badges = { '/tenancy': [unread, 'unread message', 'unread messages'], '/activity': [activity, 'new activity', 'new activities'] }

  // A new page starts at its top, unless the address points to a section.
  useLayoutEffect(() => {
    if (!hash) main.current?.scrollTo(0, 0)
  }, [pathname, hash])

  return (
    <div className="flex h-dvh flex-col overflow-hidden md:flex-row">
      <nav
        aria-label="Main"
        // Visitors on phones get the whole height: no bottom bar, "Log in" is in the top bar instead.
        className={`order-last ${user ? 'flex' : 'hidden md:flex'} shrink-0 border-t pb-[env(safe-area-inset-bottom)] md:order-first md:w-20 md:flex-col md:gap-1 md:border-t-0 md:border-r md:p-3 lg:w-60 border-line bg-card`}
      >
        <Link to="/" className="mb-4 hidden md:block">
          <img src="/vila-logo.png" alt="VILA home" className="size-12 rounded-xl bg-white p-1" />
        </Link>
        {navItems(user).map(({ to, label, short, icon: Icon }) => {
          const [count, one, many] = badges[to] ?? [0]
          return (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) =>
              `flex min-h-14 flex-1 flex-col transition-[opacity,background-color] duration-100 items-center justify-center gap-0.5 text-[11px] font-medium md:min-h-12 md:flex-none md:rounded-xl lg:flex-row lg:justify-start lg:gap-3 lg:px-3 lg:text-base ${
                isActive || (to === '/' && onDiscover) ? 'font-semibold md:bg-coral/15 [&_svg]:text-coral' : 'opacity-75 hover:opacity-100 active:opacity-100'
              }`
            }
          >
            <span className="relative flex">
              {to === '/account' ? <Avatar user={user} size="size-6 text-[10px] lg:size-5 lg:text-[9px]" className="align-top" /> : <Icon className="size-6 lg:size-5" />}
              {count > 0 && (
                <span key={count} aria-hidden="true" className="pop absolute -top-1.5 -right-2.5 min-w-5 rounded-full bg-coral px-1 text-center text-[11px] leading-5 font-bold text-white ring-2 ring-card lg:hidden">{count > 9 ? '9+' : count}</span>
              )}
            </span>
            <span className="md:hidden">{short}</span><span className="hidden md:inline">{label}</span>
            {count > 0 && (
              <span key={count} aria-hidden="true" className="pop ml-auto hidden min-w-6 rounded-full bg-coral px-1.5 text-center text-xs leading-6 font-bold text-white lg:inline-block">{count > 9 ? '9+' : count}</span>
            )}
            {count > 0 && <span className="sr-only">, {count} {count > 1 ? many : one}</span>}
          </NavLink>
          )
        })}
        <ThemeButton className="mt-auto hidden md:flex" />
      </nav>
      {/* The only scroll area of the app. "relative" keeps hidden form fields
          (position: absolute) inside it, so they never lengthen the window and
          add a second scrollbar. */}
      <main ref={main} className={`relative min-h-0 flex-1 ${user ? '' : 'max-md:pb-[env(safe-area-inset-bottom)]'} ${onFeed ? 'bg-night md:bg-page' : 'overflow-y-auto overscroll-y-contain'}`}>
        <Outlet />
      </main>
    </div>
  )
}
