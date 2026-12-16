import { Link } from 'react-router-dom'
import BookingCard from '../components/BookingCard.jsx'
import { Loadable, Page } from '../components/ui.jsx'
import { useApi } from '../lib/useApi.js'

export default function Bookings() {
  const { data, ...state } = useApi('/bookings', { live: 10000 })
  return (
    <Page title="My bookings and visits">
      <Loadable {...state}>
        {data?.length === 0 ? (
          <div className="grid justify-items-center gap-4 py-16 text-center">
            <p className="text-muted">You have not booked or scheduled anything yet.</p>
            <Link to="/explore" className="btn btn-primary">Explore properties</Link>
          </div>
        ) : (
          <ul className="grid grid-cols-1 gap-3">{data?.map((booking, i) => <BookingCard key={booking.id} index={i} booking={booking} person={booking.landlord} relation="with" />)}</ul>
        )}
      </Loadable>
    </Page>
  )
}
