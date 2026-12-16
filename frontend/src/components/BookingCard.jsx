import { CalendarDays, MapPin } from 'lucide-react'
import { Link } from 'react-router-dom'
import { bookingDates, formatPrice } from '../lib/format.js'
import { coverOf } from '../lib/media.js'
import { StatusBadge } from './ui.jsx'

/** One request in a list. "person" is the other party, shown to landlords. */
export default function BookingCard({ booking, person, action, index = 0 }) {
  const image = coverOf(booking.property)
  return (
    <li style={{ '--i': index }} className="card reveal overflow-hidden">
      <Link to={`/bookings/${booking.id}`} className="flex gap-4 p-4">
        {image && <img src={image} alt="" className="size-20 shrink-0 rounded-xl object-cover object-[50%_65%]" />}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm text-muted">{booking.nights ? 'Stay' : 'Visit'}{person && ` for ${person}`}</span>
            <StatusBadge status={booking.status} />
          </div>
          <h3 className="mt-1 line-clamp-1 font-semibold">{booking.property.title}</h3>
          <p className="mt-1 flex items-start gap-1.5 text-sm text-muted"><CalendarDays className="mt-0.5 size-4 shrink-0" /> {bookingDates(booking)}</p>
          <p className="mt-1 flex items-center justify-between gap-2 text-sm">
            <span className="flex items-center gap-1.5 text-muted"><MapPin className="size-4" /> {booking.property.neighborhood}</span>
            <span className="font-semibold">{booking.total_amount > 0 ? formatPrice(booking.total_amount) : 'Free'}</span>
          </p>
        </div>
      </Link>
      {action && <div className="border-t border-line p-3">{action}</div>}
    </li>
  )
}
