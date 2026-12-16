import { FileSignature, Pencil, Plus } from 'lucide-react'
import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import BookingCard from '../components/BookingCard.jsx'
import { LeaseList } from '../components/LeaseCard.jsx'
import ListingRow from '../components/ListingRow.jsx'
import { SuccessMark } from '../components/motion.jsx'
import StatTile from '../components/StatTile.jsx'
import { Button, ErrorNote, Loadable, Page } from '../components/ui.jsx'
import { api } from '../lib/api.js'
import { formatPrice } from '../lib/format.js'
import { useToast } from '../lib/toast.js'
import { useApi } from '../lib/useApi.js'
import { LandlordTotals } from './Tenancy.jsx'

export default function Landlord() {
  const listings = useApi('/landlord/properties', { live: 10000 })
  const requests = useApi('/landlord/bookings', { live: 10000 })
  const leases = useApi('/leases', { live: 10000 })
  const saved = useLocation().state?.saved
  const [tab, setTab] = useState('listings')
  const [error, setError] = useState(null)
  const toast = useToast()

  /**
   * Optimistic action: the list shows the new state at once ("change"),
   * the server answer is then loaded, and the list is restored if it fails.
   */
  const act = async ({ path, method, body, list, change, done }) => {
    setError(null)
    const before = list.data
    list.setData(change)
    try {
      await api(path, { method, body })
      toast(done)
    } catch (e) {
      list.setData(before)
      setError(e.message)
    }
    list.reload()
  }
  const setStatus = (id, status) => (items) => items.map((item) => (item.id === id ? { ...item, status } : item))
  const paid = requests.data?.filter((b) => b.is_paid).reduce((sum, b) => sum + b.total_amount, 0) ?? 0
  const pending = requests.data?.filter((b) => b.status === 'pending').length ?? 0

  return (
    <Page title="My listings" wide action={<Link to="/landlord/new" className="btn btn-primary"><Plus className="size-5" /> Add a property</Link>}>
      {saved && (
        <p role="status" className="reveal mb-4 flex items-center gap-3 rounded-xl border border-success/40 bg-success/10 p-3 text-sm font-medium text-success">
          <SuccessMark className="size-6" /> {saved === 'created' ? 'Property sent. It goes online after approval by an administrator.' : 'Changes saved. A changed listing is reviewed before it goes online again.'}
        </p>
      )}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <StatTile label="Online listings" value={listings.data?.filter((p) => p.status === 'approved').length ?? '-'} />
        <StatTile label="Pending requests" value={requests.data ? pending : '-'} />
        <div className="col-span-2 lg:col-span-1"><StatTile label="Paid by tenants" value={requests.data ? formatPrice(paid) : '-'} /></div>
      </div>
      <div className="my-5 flex gap-2">
        <button className="chip" aria-pressed={tab === 'listings'} onClick={() => setTab('listings')}>Properties</button>
        <button className="chip" aria-pressed={tab === 'requests'} onClick={() => setTab('requests')}>Requests{pending > 0 && ` (${pending})`}</button>
        <button className="chip" aria-pressed={tab === 'tenancy'} onClick={() => setTab('tenancy')}>Tenancy</button>
      </div>
      <div className="mb-3 empty:hidden"><ErrorNote>{error}</ErrorNote></div>

      {tab === 'tenancy' && (
        <Loadable {...leases} empty={leases.data?.length === 0 && 'No lease yet. Offer one after a confirmed visit, or by e-mail.'}>
          <div className="mb-4 flex justify-end"><Link to="/tenancy/new" className="btn btn-primary"><FileSignature className="size-4" /> Offer a lease</Link></div>
          {leases.data && <LandlordTotals leases={leases.data} />}
          <LeaseList leases={leases.data ?? []} />
        </Loadable>
      )}
      {tab === 'tenancy' ? null : tab === 'listings' ? (
        <Loadable {...listings} empty={listings.data?.length === 0 && 'You have no listing yet.'}>
          <ul className="grid grid-cols-1 gap-3">
            {listings.data?.map((property, i) => (
              <ListingRow key={property.id} index={i} property={property} note={`${property.views_count} views, ${property.likes_count} likes`}>
                <Link to={`/landlord/${property.id}/edit`} className="btn btn-outline"><Pencil className="size-4" /> Edit</Link>
                {['approved', 'unavailable'].includes(property.status) && (
                  <Button variant="outline" onClick={() => {
                    const publish = property.status === 'unavailable'
                    act({
                      path: `/properties/${property.id}/availability`, method: 'PATCH', body: { available: publish }, list: listings,
                      change: setStatus(property.id, publish ? 'approved' : 'unavailable'), done: publish ? 'Listing back online' : 'Listing withdrawn',
                    })
                  }}>
                    {property.status === 'approved' ? 'Withdraw' : 'Publish'}
                  </Button>
                )}
              </ListingRow>
            ))}
          </ul>
        </Loadable>
      ) : (
        <Loadable {...requests} empty={requests.data?.length === 0 && 'No request received yet.'}>
          <ul className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            {requests.data?.map((booking, i) => (
              <BookingCard key={booking.id} index={i} booking={booking} person={booking.tenant}
                action={booking.status === 'pending' && booking.total_amount === 0 ? (
                  <Button className="btn-lg w-full" onClick={() => act({
                    path: `/bookings/${booking.id}/confirm`, method: 'POST', list: requests,
                    change: setStatus(booking.id, 'confirmed'), done: 'Visit confirmed',
                  })}>Confirm the visit</Button>
                ) : !booking.nights && ['confirmed', 'completed'].includes(booking.status) && (
                  // After a visit, the landlord can turn it into a digital lease.
                  <Link to={`/tenancy/new?booking=${booking.id}`} className="btn btn-outline btn-lg w-full"><FileSignature className="size-4" /> Offer a lease</Link>
                )} />
            ))}
          </ul>
        </Loadable>
      )}
    </Page>
  )
}
