import { BadgeCheck, Bookmark, CalendarCheck, ChevronRight, LogOut } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Button, Page } from '../components/ui.jsx'
import { useAuth } from '../context/auth.js'
import { formatPhone, ROLES } from '../lib/format.js'

export default function Account() {
  const { user, logout } = useAuth()
  const links = [
    { to: '/bookings', label: 'My bookings and visits', icon: CalendarCheck },
    { to: '/explore?saved=1', label: 'Saved properties', icon: Bookmark },
  ]

  return (
    <Page title="Account">
      <div className="card p-5">
        <p className="flex items-center gap-2 text-lg font-semibold">
          {user.name} {user.is_verified && <BadgeCheck className="size-5 text-coral" aria-label="Verified" />}
        </p>
        <p className="text-muted">{ROLES[user.role]}</p>
        <p className="mt-3 break-all text-sm">{user.email}</p>
        <p className="text-sm">{formatPhone(user.phone)}</p>
      </div>
      <div className="card mt-4 divide-y divide-line">
        {links.map(({ to, label, icon: Icon }) => (
          <Link key={to} to={to} className="flex min-h-14 items-center gap-3 px-5 font-medium">
            <Icon className="size-5 text-coral" /> {label} <ChevronRight className="ml-auto size-5 text-muted" />
          </Link>
        ))}
      </div>
      <Button variant="outline" className="mt-6 w-full" onClick={logout}><LogOut className="size-4" /> Log out</Button>
    </Page>
  )
}
