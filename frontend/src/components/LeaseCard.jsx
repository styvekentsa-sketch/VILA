import { CalendarDays, MessageCircle, Wallet, Wrench } from 'lucide-react'
import { Link } from 'react-router-dom'
import { formatDate, formatPrice } from '../lib/format.js'
import { coverOf } from '../lib/media.js'
import { useUnread } from '../lib/unread.js'
import Avatar from './Avatar.jsx'
import { StatusBadge } from './ui.jsx'

/** One lease in a list, with what needs attention: money due, open repairs, unread messages. */
export default function LeaseCard({ lease, index = 0 }) {
  const image = coverOf(lease.property)
  const other = lease.is_tenant ? lease.landlord : lease.tenant
  // The live count once it has arrived, the count of the page load until then.
  const unread = useUnread(lease.id) ?? lease.unread_messages
  return (
    <li style={{ '--i': index }} className="card reveal overflow-hidden">
      <Link to={`/tenancy/${lease.id}`} className="flex gap-4 p-4">
        {image && <img src={image} alt="" className="size-20 shrink-0 rounded-xl object-cover object-[50%_65%]" />}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="flex min-w-0 items-center gap-2 text-sm text-muted"><Avatar user={other} size="xs" /><span className="truncate">{lease.is_tenant ? 'Landlord' : 'Tenant'}: {other.name}</span></span>
            <StatusBadge status={lease.status} />
          </div>
          <h3 className="mt-1 line-clamp-1 font-semibold">{lease.property.title}</h3>
          <p className="mt-1 flex items-start gap-1.5 text-sm text-muted">
            <CalendarDays className="mt-0.5 size-4 shrink-0" /> {formatDate(lease.start_date)} to {formatDate(lease.end_date)}
          </p>
          <p className="mt-1 text-sm"><span className="font-semibold">{formatPrice(lease.monthly_rent)}</span> <span className="text-muted">/ month</span></p>
        </div>
      </Link>
      {(lease.balance_due > 0 || lease.open_tickets > 0 || unread > 0) && (
        <div className="flex flex-wrap gap-x-4 gap-y-1 border-t border-line px-4 py-3 text-sm">
          {lease.balance_due > 0 && (
            <span className={`flex items-center gap-1.5 font-medium ${lease.overdue_count > 0 ? 'text-danger' : ''}`}>
              <Wallet className="size-4" /> {formatPrice(lease.balance_due)} {lease.overdue_count > 0 ? 'overdue' : 'to pay'}
            </span>
          )}
          {lease.open_tickets > 0 && <span className="flex items-center gap-1.5"><Wrench className="size-4" /> {lease.open_tickets} open {lease.open_tickets > 1 ? 'repairs' : 'repair'}</span>}
          {unread > 0 && <span key={unread} className="fade-in flex items-center gap-1.5 font-medium text-coral"><MessageCircle className="size-4" /> {unread} new {unread > 1 ? 'messages' : 'message'}</span>}
        </div>
      )}
    </li>
  )
}

/** The leases of the connected user, used on the Tenancy page and in the landlord dashboard. */
export function LeaseList({ leases }) {
  return <ul className="grid grid-cols-1 gap-3 lg:grid-cols-2">{leases.map((lease, i) => <LeaseCard key={lease.id} index={i} lease={lease} />)}</ul>
}
